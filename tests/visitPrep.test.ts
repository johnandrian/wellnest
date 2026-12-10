// Visit prep from the user's own data: "Since your last visit", the checklist items it ticks, and the user's own
// questions next to the suggested ones (convex/questions.ts).
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "../convex/_generated/api";
import { Id } from "../convex/_generated/dataModel";
import { shiftDate } from "../convex/lib/insights";
import { createAppUser, setEnv, setup } from "./helpers";

// Tuesday 1 December 2026, 18:00 UTC.
const NOW = Date.parse("2026-12-01T18:00:00Z");
const TODAY = "2026-12-01";
const DAY = 86_400_000;

beforeEach(() => {
  vi.useFakeTimers();
  setEnv();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("since your last visit", () => {
  test("goes back to the last visit with the same clinician, with medicine changes, use, and days logged", async () => {
    // The account and a medication from 40 days ago.
    vi.setSystemTime(NOW - 40 * DAY);
    const t = setup();
    const { as, userId } = await createAppUser(t);
    const ibu = (await as.mutation(api.reminders.add, { name: "Ibuprofen", schedule: { kind: "asNeeded" } })) as Id<"medications">;
    const dr = (await as.mutation(api.visits.addTeamMember, { name: "Dr. Lee" })) as Id<"careTeam">;
    const visit = (kind: "done" | "upcoming", startsAt: number, clinicianId?: Id<"careTeam">) =>
      t.run((ctx) => ctx.db.insert("visits", { userId, title: "Check-up", kind: "in_person", startsAt, status: kind, ...(clinicianId && { clinicianId }) }));
    await visit("done", NOW - 30 * DAY, dr);
    // A blood draw last week, with no clinician: not "the last visit" for Dr. Lee.
    await visit("done", NOW - 5 * DAY);
    const next = await visit("upcoming", NOW + 3 * DAY, dr);

    // Started 20 days ago; two doses this month; logged on 5 of the last 7 days.
    vi.setSystemTime(NOW - 20 * DAY);
    const mtx = (await as.mutation(api.reminders.add, { name: "Methotrexate", schedule: { kind: "asNeeded" } })) as Id<"medications">;
    vi.setSystemTime(NOW);
    await as.mutation(api.reminders.takeNow, { medicationId: ibu, at: NOW - 2 * DAY });
    await as.mutation(api.reminders.takeNow, { medicationId: ibu, at: NOW - DAY });
    for (const n of [0, 1, 2, 4, 6]) await as.mutation(api.daily.log, { mood: 3, date: shiftDate(TODAY, -n) });

    const since = (await as.query(api.questions.since, { id: next, now: NOW }))!;
    expect(since.last).toEqual({ title: "Check-up", startsAt: NOW - 30 * DAY });
    expect(since.from).toBe(shiftDate(TODAY, -30));
    expect(since.sinceLast).toBe(true);
    expect(since.logged).toBe(5);
    expect(since.changes).toEqual([{ name: "Methotrexate", kind: "started", date: shiftDate(TODAY, -20) }]);
    expect(since.use).toContainEqual({ name: "Ibuprofen", kind: "asNeeded", doses: 2, days: 2, of: 28 });
    expect(since.use.map((u) => u.name)).toContain("Methotrexate");
    expect(since.summary).toBe(false);
    expect(mtx).toBeTruthy();

    // A summary made for this visit ticks "Print or share a summary".
    await t.run((ctx) => ctx.db.insert("visitSummaries", { userId, days: 30, status: "ready", text: "Summary", visitId: next }));
    expect((await as.query(api.questions.since, { id: next, now: NOW }))!.summary).toBe(true);
  });

  test("someone else's visit gives nothing", async () => {
    vi.setSystemTime(NOW);
    const t = setup();
    const a = await createAppUser(t);
    const b = await createAppUser(t);
    const id = await t.run((ctx) => ctx.db.insert("visits", { userId: a.userId, title: "Mine", kind: "phone", startsAt: NOW + DAY, status: "upcoming" }));
    expect(await b.as.query(api.questions.since, { id, now: NOW })).toBeNull();
  });
});

describe("your own questions", () => {
  test("added at the end, kept when new ones are suggested, and a repeat suggestion says nothing changed", async () => {
    vi.setSystemTime(NOW);
    const t = setup();
    const { as, userId } = await createAppUser(t);
    const id = await t.run((ctx) => ctx.db.insert("visits", { userId, title: "Check-up", kind: "in_person", startsAt: NOW + DAY, status: "upcoming", questions: ["A?", "B?"] }));
    await as.mutation(api.questions.add, { id, text: "  Can I   stop the ibuprofen? " });
    await expect(as.mutation(api.questions.add, { id, text: "can i stop the ibuprofen?" })).rejects.toThrow(/already/);
    await expect(as.mutation(api.questions.add, { id, text: " " })).rejects.toThrow(/Write/);
    const get = () => t.run((ctx) => ctx.db.get(id));
    expect(await get()).toMatchObject({ questions: ["A?", "B?", "Can I stop the ibuprofen?"], mine: ["Can I stop the ibuprofen?"] });

    // New suggestions replace the old ones; the user's own goes first.
    expect(await t.mutation(internal.questions.save, { id, questions: ["C?", "D?"] })).toEqual({ questions: ["Can I stop the ibuprofen?", "C?", "D?"], changed: true });
    // The same again (with the user's own among them): nothing changed. A new order is a change.
    expect(await t.mutation(internal.questions.save, { id, questions: ["can i stop the ibuprofen?", "c?", "D?"] })).toMatchObject({ changed: false });
    expect(await t.mutation(internal.questions.save, { id, questions: ["D?", "C?"] })).toMatchObject({ changed: true });

    // Removing it removes it from the user's own too.
    await as.mutation(api.questions.remove, { id, index: 0 });
    expect(await get()).toMatchObject({ questions: ["D?", "C?"] });
    expect((await get())!.mine).toBeUndefined();
  });
});

describe("after the visit", () => {
  test("an answer under each question, kept with it when the list changes, and read by the model", async () => {
    vi.setSystemTime(NOW);
    const t = setup();
    const { as, userId } = await createAppUser(t);
    const id = await t.run((ctx) => ctx.db.insert("visits", { userId, title: "Check-up", kind: "in_person", startsAt: NOW - DAY, status: "done", questions: ["A?", "B?", "C?"] }));
    await as.mutation(api.questions.answer, { id, index: 1, text: "  Yes, keep going. " });
    await expect(as.mutation(api.questions.answer, { id, index: 3, text: "x" })).rejects.toThrow(/isn't on the list/);
    const get = () => t.run((ctx) => ctx.db.get(id));
    expect((await get())!.answers).toEqual(["", "Yes, keep going.", ""]);
    // Moving B up takes its answer with it; removing A drops A's.
    await as.mutation(api.questions.move, { id, index: 1 });
    expect(await get()).toMatchObject({ questions: ["B?", "A?", "C?"], answers: ["Yes, keep going.", "", ""] });
    await as.mutation(api.questions.remove, { id, index: 1 });
    expect(await get()).toMatchObject({ questions: ["B?", "C?"], answers: ["Yes, keep going.", ""] });
    const text = await t.query(internal.visits.textFor, { userId, from: NOW - 2 * DAY, to: NOW });
    expect(text).toContain("Asked: B? Answer: Yes, keep going.");
    // Reopened, with new suggestions: the user's own question keeps its answer.
    await t.run((ctx) => ctx.db.patch(id, { status: "upcoming", mine: ["C?"] }));
    await as.mutation(api.questions.answer, { id, index: 1, text: "Not yet." });
    await t.mutation(internal.questions.save, { id, questions: ["D?"] });
    expect(await get()).toMatchObject({ questions: ["C?", "D?"], answers: ["Not yet.", ""] });
    await as.mutation(api.questions.answer, { id, index: 0, text: "" });
    // Clearing the only answer leaves none.
    expect((await get())!.answers).toBeUndefined();
  });

  test("a first visit with a clinician doesn't count someone else's visit as the last one, and covers at least two weeks", async () => {
    vi.setSystemTime(NOW - 10 * DAY);
    const t = setup();
    const { as, userId } = await createAppUser(t);
    const pt = (await as.mutation(api.visits.addTeamMember, { name: "Sam" })) as Id<"careTeam">;
    vi.setSystemTime(NOW);
    await t.run((ctx) => ctx.db.insert("visits", { userId, title: "Blood test", kind: "in_person", startsAt: NOW - DAY, status: "done" }));
    const id = await t.run((ctx) => ctx.db.insert("visits", { userId, title: "Physical therapy", kind: "in_person", startsAt: NOW + DAY, status: "upcoming", clinicianId: pt }));
    const since = (await as.query(api.questions.since, { id, now: NOW }))!;
    expect(since).toMatchObject({ last: null, sinceLast: false, from: shiftDate(TODAY, -60) });
    // Without a clinician the blood test is the last visit, but the window is still two weeks.
    const other = await t.run((ctx) => ctx.db.insert("visits", { userId, title: "Check-up", kind: "phone", startsAt: NOW + DAY, status: "upcoming" }));
    expect((await as.query(api.questions.since, { id: other, now: NOW }))!).toMatchObject({ last: { title: "Blood test" }, sinceLast: false, from: shiftDate(TODAY, -14) });
  });
});
