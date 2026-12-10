// Visit prep from the user's own data: "Since your last visit" and the checklist items it ticks (convex/questions.ts).
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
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
