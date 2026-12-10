// Patterns grouped by cause, and how sure each one is (convex/lib/insights.ts, convex/lib/insightsText.ts).
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { dateList, findPatterns, groupPatterns, Inputs, shiftDate } from "../convex/lib/insights";
import { groupText } from "../convex/lib/insightsText";
import { setEnv } from "./helpers";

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
