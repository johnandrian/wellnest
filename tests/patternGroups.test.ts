// Patterns grouped by cause, how sure each one is, missed doses as a cause, and medications that take weeks to work
// (convex/lib/insights.ts, convex/lib/insightsText.ts, convex/medications.ts).
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { dateList, findPatterns, groupPatterns, Inputs, medEffects, shiftDate, slowWeeksFor } from "../convex/lib/insights";
import { groupText, medEffectText } from "../convex/lib/insightsText";
import { doseDays } from "../convex/medications";
import { createAppUser, setEnv, setup } from "./helpers";

// Sunday 1 November 2026, 18:10 UTC.
const NOW = Date.parse("2026-11-01T18:10:00Z");
const TODAY = "2026-11-01";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  setEnv();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const empty = (): Inputs => ({ entries: [], trackers: [], daily: [], health: [], weather: [] });
const lastDays = (n: number, end = TODAY) => dateList(shiftDate(end, -(n - 1)), end);
const pain = (date: string, severity: number) => ({ date, at: Date.parse(`${date}T12:00:00Z`), tracker: "pain" as const, pain: { severity, locations: [], types: [] } });

describe("grouped patterns", () => {
  test("one line per cause, listing everything that was worse with it", () => {
    const days = lastDays(20);
    const input: Inputs = {
      ...empty(),
      trackers: days.map((d, i) => pain(d, i % 2 ? 3 : 7)),
      daily: days.map((d, i) => ({ date: d, energy: i % 2 ? 4 : 2 })),
      health: days.map((d, i) => ({ date: d, metrics: { sleepHours: i % 2 ? 8 : 5 } })),
    };
    const groups = groupPatterns(findPatterns(input, days, 12));
    expect(groups[0]).toMatchObject({ factor: "sleepHours", side: "below", days: 10 });
    expect(groups[0].items.map((p) => p.outcome).sort()).toEqual(["energy", "pain"]);
    expect(groupText(groups[0], "en")).toMatch(/^On days with under 6\.5 h of sleep \(10 days\): (pain 7\/10 vs 3\/10 and energy|energy .* and pain 7\/10 vs 3\/10)/);
    expect(groupText(groups[0], "es")).toMatch(/^Los días con menos de 6,5 h de sueño \(10 días\): /);
  });

  test("fewer than 8 days on the worse side is an early sign", () => {
    const days = lastDays(20);
    // A fever on 5 of the 20 days, with more pain.
    const temp = (date: string, c: number) => ({ date, at: Date.parse(`${date}T09:00:00Z`), tracker: "temperature" as const, temperature: { c } });
    const input: Inputs = { ...empty(), trackers: days.flatMap((d, i) => [pain(d, i % 4 ? 3 : 7), temp(d, i % 4 ? 36.8 : 38.4)]) };
    const [g] = groupPatterns(findPatterns(input, days, 12));
    expect(g).toMatchObject({ factor: "fever", days: 5 });
    expect(groupText(g, "en")).toBe("Early sign: on days with a fever (5 days): pain 7/10 vs 3/10.");
    expect(groupText(g, "zh")).toMatch(/^初步迹象：/);
  });
});

describe("missed doses", () => {
  test("a missed scheduled dose that day or the day before is a cause", () => {
    const days = lastDays(20);
    // A dose missed every fifth day; pain is up that day and the next.
    const doses = days.map((d, i) => ({ date: d, missed: i % 5 === 0 }));
    const input: Inputs = { ...empty(), doses, trackers: days.map((d, i) => pain(d, i % 5 <= 1 ? 7 : 3)) };
    const [g] = groupPatterns(findPatterns(input, days, 12));
    expect(g).toMatchObject({ factor: "missedDose", side: "yes", days: 8 });
    expect(groupText(g, "en")).toBe("On days with a missed dose that day or the day before (8 days): pain 7/10 vs 3/10.");
  });

  test("dose days: each local date with an answered scheduled dose, missed if one was skipped; unanswered days and today left out", async () => {
    // Added five days ago, at 8 AM UTC daily.
    vi.setSystemTime(Date.parse("2026-10-27T06:00:00Z"));
    const t = setup();
    const { userId } = await createAppUser(t);
    const medicationId = await t.run((ctx) =>
      ctx.db.insert("medications", { userId, name: "Metformin", schedule: { kind: "daily", times: ["08:00"] }, timeZone: "UTC", utcOffsetMin: 0, active: true }),
    );
    vi.setSystemTime(NOW);
    const at = (date: string) => Date.parse(`${date}T08:00:00Z`);
    await t.run(async (ctx) => {
      for (const d of ["2026-10-27", "2026-10-28", "2026-10-30"]) await ctx.db.insert("doseLogs", { userId, medicationId, dueAt: at(d), status: "taken" });
      await ctx.db.insert("doseLogs", { userId, medicationId, dueAt: at("2026-10-29"), status: "skipped" });
      await ctx.db.insert("doseLogs", { userId, medicationId, dueAt: at(TODAY), status: "taken" });
    });
    const days = await t.run((ctx) => doseDays(ctx, userId, "2026-10-20", TODAY));
    expect(days).toEqual([
      { date: "2026-10-27", missed: false },
      { date: "2026-10-28", missed: false },
      { date: "2026-10-29", missed: true },
      { date: "2026-10-30", missed: false },
    ]);
  });
});

describe("medications that take weeks to work", () => {
  test("known by generic or brand name, anywhere in the name", () => {
    expect(slowWeeksFor("Plaquenil 200 mg")).toBe(12);
    expect(slowWeeksFor("My pill", "sertraline")).toBe(6);
    expect(slowWeeksFor("Ibuprofen")).toBeUndefined();
  });

  test("too early to tell inside those weeks; a before and after once they've passed", () => {
    const days = lastDays(80);
    const recent = shiftDate(TODAY, -9);
    const input = { ...empty(), trackers: days.map((d) => pain(d, d < recent ? 7 : 6)) };
    const [early] = medEffects(input, [{ name: "Methotrexate", kind: "started", date: recent, slowWeeks: 6 }], days, TODAY);
    expect(early.early).toBe(true);
    expect(medEffectText(early, "en")).toBe("Methotrexate (started Oct 23): too early to tell. It usually takes about 6 weeks to work.");
    const old = shiftDate(TODAY, -50);
    const input2 = { ...empty(), trackers: days.map((d) => pain(d, d < old ? 7 : 3)) };
    const [done] = medEffects(input2, [{ name: "Methotrexate", kind: "started", date: old, slowWeeks: 6 }], days, TODAY);
    expect(done.early).toBeUndefined();
    expect(medEffectText(done, "en")).toMatch(/^Pain since starting Methotrexate/);
  });

  test("too early to tell is one row per medication, after the clear results", () => {
    const days = lastDays(80);
    const recent = shiftDate(TODAY, -9);
    const old = shiftDate(TODAY, -40);
    const input = { ...empty(), trackers: days.map((d) => pain(d, d < old ? 8 : d < recent ? 5 : 2)), daily: days.map((d) => ({ date: d, energy: d < recent ? 2 : 4 })) };
    const effects = medEffects(input, [{ name: "Sertraline", kind: "started", date: recent, slowWeeks: 6 }, { name: "Metformin", kind: "dose_changed", date: old }], days, TODAY);
    expect(effects.map((e) => [e.name, !!e.early])).toEqual([["Metformin", false], ["Sertraline", true]]);
  });
});
