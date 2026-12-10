// As-needed limits, why a dose was taken or skipped, and how a medication has been taken lately (convex/reminders.ts,
// convex/medications.ts).
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import { Id } from "../convex/_generated/dataModel";
import { checkSchedule, describeSchedule } from "../convex/lib/reminders";
import { createAppUser, setEnv, setup } from "./helpers";

// Monday 2026-11-02, 10:00 in Los Angeles.
const NOW = Date.parse("2026-11-02T18:00:00Z");
const H = 3_600_000;
const LA = "America/Los_Angeles";
const DAY = { from: Date.parse("2026-11-02T08:00:00Z"), to: Date.parse("2026-11-03T08:00:00Z") };

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  setEnv();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

async function user(t: ReturnType<typeof setup>) {
  const u = await createAppUser(t);
  await u.as.mutation(api.chat.setTimeZone, { timeZone: LA, utcOffsetMin: -480 });
  return u;
}

describe("as-needed limits", () => {
  test("keeps sensible limits and says them to the model", () => {
    expect(checkSchedule({ kind: "asNeeded", minHours: 5.8, maxPerDay: 3 })).toEqual({ schedule: { kind: "asNeeded", minHours: 6, maxPerDay: 3 } });
    expect(checkSchedule({ kind: "asNeeded" })).toEqual({ schedule: { kind: "asNeeded" } });
    expect(checkSchedule({ kind: "asNeeded", minHours: 0 })).toHaveProperty("error");
    expect(checkSchedule({ kind: "asNeeded", maxPerDay: 2.5 })).toHaveProperty("error");
    expect(describeSchedule({ kind: "asNeeded", minHours: 6, maxPerDay: 3 })).toBe("as needed (at least 6 hours apart, at most 3 in 24 hours)");
  });

  test("today's list has the limits and last night's doses, for the too-soon check", async () => {
    const t = setup();
    const { as } = await user(t);
    const id = (await as.mutation(api.reminders.add, { name: "Ibuprofen", schedule: { kind: "asNeeded", minHours: 6, maxPerDay: 3 } })) as Id<"medications">;
    // 11 PM last night and 9 AM today.
    const lastNight = await as.mutation(api.reminders.takeNow, { medicationId: id, at: NOW - 11 * H });
    const morning = await as.mutation(api.reminders.takeNow, { medicationId: id, at: NOW - H });
    const [ibu] = (await as.query(api.reminders.today, DAY))!.asNeeded;
    expect(ibu).toMatchObject({ minHours: 6, maxPerDay: 3, taken: [morning], reasons: [null] });
    expect(ibu.recent).toEqual([lastNight, morning]);
  });
});

describe("reasons", () => {
  test("what an as-needed dose was for, offered again next time", async () => {
    const t = setup();
    const { as } = await user(t);
    const id = (await as.mutation(api.reminders.add, { name: "Ibuprofen", schedule: { kind: "asNeeded" } })) as Id<"medications">;
    const at = await as.mutation(api.reminders.takeNow, { medicationId: id });
    await as.mutation(api.reminders.setReason, { medicationId: id, dueAt: at, reason: "  Headache " });
    const [ibu] = (await as.query(api.reminders.today, DAY))!.asNeeded;
    expect(ibu.reasons).toEqual(["Headache"]);
    expect(ibu.pastReasons).toEqual(["Headache"]);
    await expect(as.mutation(api.reminders.setReason, { medicationId: id, dueAt: at + 1, reason: "x" })).rejects.toThrow("Log the dose first");
  });

  test("why a dose was skipped, dropped when the answer changes to taken", async () => {
    const t = setup();
    vi.setSystemTime(NOW - 24 * H);
    const { as } = await user(t);
    const id = (await as.mutation(api.reminders.add, { name: "Metformin", schedule: { kind: "daily", times: ["08:00"] } })) as Id<"medications">;
    vi.setSystemTime(NOW);
    const [dose] = (await as.query(api.reminders.today, DAY))!.doses;
    await as.mutation(api.reminders.mark, { medicationId: id, dueAt: dose.dueAt, status: "skipped" });
    await as.mutation(api.reminders.setReason, { medicationId: id, dueAt: dose.dueAt, reason: "ranOut" });
    expect((await as.query(api.reminders.today, DAY))!.doses[0]).toMatchObject({ status: "skipped", reason: "ranOut" });
    await as.mutation(api.reminders.mark, { medicationId: id, dueAt: dose.dueAt, status: "taken" });
    expect((await as.query(api.reminders.today, DAY))!.doses[0]).toMatchObject({ status: "taken", reason: null });
  });
});

describe("recent use", () => {
  test("scheduled: doses taken out of those due, once they're 2 hours past due", async () => {
    const t = setup();
    vi.setSystemTime(NOW - 3 * 24 * H);
    const { as } = await user(t);
    const id = (await as.mutation(api.reminders.add, { name: "Metformin", schedule: { kind: "daily", times: ["08:00"] } })) as Id<"medications">;
    vi.setSystemTime(NOW);
    // Due Oct 31, Nov 1, and Nov 2 at 08:00 (counted once 2 hours have passed, at 10:00): take two.
    const due = [Date.parse("2026-10-31T15:00:00Z"), Date.parse("2026-11-01T16:00:00Z")];
    for (const dueAt of due) {
      vi.setSystemTime(dueAt);
      await as.mutation(api.reminders.mark, { medicationId: id, dueAt, status: "taken" });
    }
    vi.setSystemTime(NOW);
    expect(await as.query(api.medications.use, { id, now: NOW - 60_000 })).toEqual({ kind: "scheduled", taken: 2, due: 2, of: 30 });
    expect(await as.query(api.medications.use, { id, now: NOW + 60_000 })).toEqual({ kind: "scheduled", taken: 2, due: 3, of: 30 });
  });

  test("as needed: doses and the days they were on", async () => {
    const t = setup();
    const { as } = await user(t);
    const id = (await as.mutation(api.reminders.add, { name: "Ibuprofen", schedule: { kind: "asNeeded" } })) as Id<"medications">;
    for (const ago of [1, 3, 30]) await as.mutation(api.reminders.takeNow, { medicationId: id, at: NOW - ago * H });
    expect(await as.query(api.medications.use, { id, now: NOW })).toEqual({ kind: "asNeeded", doses: 3, days: 2, of: 28 });
  });
});

describe("review fixes", () => {
  test("days paused and resumed don't count as missed doses", async () => {
    vi.setSystemTime(NOW - 20 * 24 * H);
    const t = setup();
    const { as } = await user(t);
    const id = (await as.mutation(api.reminders.add, { name: "Metformin", schedule: { kind: "daily", times: ["08:00"] } })) as Id<"medications">;
    vi.setSystemTime(NOW - 15 * 24 * H);
    await as.mutation(api.medications.pause, { id });
    vi.setSystemTime(NOW - 5 * 24 * H);
    await as.mutation(api.medications.resume, { id });
    vi.setSystemTime(NOW);
    const use = await as.query(api.medications.use, { id, now: NOW });
    // About 10 days of doses due (20 days less the 10 paused), none marked.
    expect(use).toMatchObject({ kind: "scheduled", taken: 0 });
    expect((use as { due: number }).due).toBeGreaterThanOrEqual(9);
    expect((use as { due: number }).due).toBeLessThanOrEqual(11);
  });

  test("a dose two days ago still counts for a 72-hour gap", async () => {
    const t = setup();
    const { as } = await user(t);
    const id = (await as.mutation(api.reminders.add, { name: "Pill", schedule: { kind: "asNeeded", minHours: 72 } })) as Id<"medications">;
    const twoDaysAgo = await as.mutation(api.reminders.takeNow, { medicationId: id, at: NOW - 50 * H });
    const [pill] = (await as.query(api.reminders.today, DAY))!.asNeeded;
    expect(pill.recent).toEqual([twoDaysAgo]);
  });
});
