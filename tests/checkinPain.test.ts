// Pain in the daily check-in (convex/trackers.ts checkinPain, logCheckinPain).
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import { createAppUser, setEnv, setup } from "./helpers";

// Monday 2026-11-02, 10:00 in Los Angeles.
const NOW = Date.parse("2026-11-02T18:00:00Z");
const TODAY = "2026-11-02";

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
  await u.as.mutation(api.chat.setTimeZone, { timeZone: "America/Los_Angeles", utcOffsetMin: -480 });
  return u;
}

describe("pain in the check-in", () => {
  test("only for people who track pain", async () => {
    const t = setup();
    const { as, userId } = await user(t);
    expect(await as.query(api.trackers.checkinPain, { date: TODAY })).toBeNull();
    await t.run((ctx) => ctx.db.patch(userId, { focus: ["pain"] }));
    expect(await as.query(api.trackers.checkinPain, { date: TODAY })).toEqual({ severity: null, locations: [], types: [], last: null });
  });

  test("a tap saves today's pain, a second tap changes it, and same as last time copies where it hurt", async () => {
    const t = setup();
    const { as } = await user(t);
    await as.mutation(api.trackers.add, { tracker: "pain", date: "2026-11-01", pain: { severity: 6, locations: ["left_hand", "right_hand"], types: ["aching"] } });
    expect((await as.query(api.trackers.checkinPain, { date: TODAY }))!.last).toEqual({ locations: ["left_hand", "right_hand"], types: ["aching"] });

    await as.mutation(api.trackers.logCheckinPain, { date: TODAY, severity: 3 });
    await as.mutation(api.trackers.logCheckinPain, { date: TODAY, severity: 4 });
    expect(await as.query(api.trackers.checkinPain, { date: TODAY })).toMatchObject({ severity: 4, locations: [], types: [] });

    await as.mutation(api.trackers.logCheckinPain, { date: TODAY, severity: 4, sameAsLast: true });
    expect(await as.query(api.trackers.checkinPain, { date: TODAY })).toMatchObject({ severity: 4, locations: ["left_hand", "right_hand"], types: ["aching"] });
    // Still one entry for today, so the day's pain isn't counted twice.
    const today = await t.run((ctx) => ctx.db.query("trackerEntries").filter((q) => q.eq(q.field("date"), TODAY)).collect());
    expect(today).toHaveLength(1);
  });

  test("a phone a day ahead of the saved time zone still changes one entry, not one per tap", async () => {
    const t = setup();
    const { as, userId } = await user(t);
    await t.run((ctx) => ctx.db.patch(userId, { focus: ["pain"] }));
    await as.mutation(api.trackers.logCheckinPain, { date: "2026-11-03", severity: 4 });
    await as.mutation(api.trackers.logCheckinPain, { date: "2026-11-03", severity: 6 });
    const rows = await t.run((ctx) => ctx.db.query("trackerEntries").collect());
    expect(rows.map((e) => [e.date, e.pain?.severity])).toEqual([[TODAY, 6]]);
    expect((await as.query(api.trackers.checkinPain, { date: "2026-11-03" }))!.severity).toBe(6);
  });
});
