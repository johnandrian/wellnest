// Medication reminders follow the person's time zone when it changes (convex/chat.ts setTimeZone).
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import { Id } from "../convex/_generated/dataModel";
import { nextDue } from "../convex/lib/reminders";
import { createAppUser, setEnv, setup } from "./helpers";

// Monday 2026-11-02, 10:00 in Los Angeles.
const NOW = Date.parse("2026-11-02T18:00:00Z");
const LA = "America/Los_Angeles";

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

describe("time zone", () => {
  test("medications added before the app knew the time zone move to it", async () => {
    const t = setup();
    const { as } = await createAppUser(t);
    const id = (await as.mutation(api.reminders.add, { name: "Metformin", schedule: { kind: "daily", times: ["08:00"] } })) as Id<"medications">;
    expect((await t.run((ctx) => ctx.db.get(id)))!.timeZone).toBe("UTC");
    await as.mutation(api.chat.setTimeZone, { timeZone: LA, utcOffsetMin: -480 });
    const med = (await t.run((ctx) => ctx.db.get(id)))!;
    expect(med).toMatchObject({ timeZone: LA, utcOffsetMin: -480 });
    // 08:00 tomorrow in Los Angeles, not 08:00 UTC.
    expect(med.nextAt).toBe(nextDue({ kind: "daily", times: ["08:00"] }, NOW, LA));
    expect(new Date(med.nextAt!).toISOString()).toBe("2026-11-03T16:00:00.000Z");
  });

  test("moving to another zone keeps the clock times there", async () => {
    const t = setup();
    const { as } = await createAppUser(t);
    await as.mutation(api.chat.setTimeZone, { timeZone: LA, utcOffsetMin: -480 });
    const id = (await as.mutation(api.reminders.add, { name: "Metformin", schedule: { kind: "daily", times: ["08:00"] } })) as Id<"medications">;
    await as.mutation(api.chat.setTimeZone, { timeZone: "America/New_York", utcOffsetMin: -300 });
    const med = (await t.run((ctx) => ctx.db.get(id)))!;
    expect(med.timeZone).toBe("America/New_York");
    expect(new Date(med.nextAt!).toISOString()).toBe("2026-11-03T13:00:00.000Z");
  });

  test("a dose answered this morning moves with it, so it isn't shown or reminded again", async () => {
    // 09:00 Monday in New York: the 08:00 dose was taken.
    vi.setSystemTime(Date.parse("2026-11-02T14:00:00Z"));
    const t = setup();
    const { as } = await createAppUser(t);
    await as.mutation(api.chat.setTimeZone, { timeZone: "America/New_York", utcOffsetMin: -300 });
    const id = (await as.mutation(api.reminders.add, { name: "Methotrexate", schedule: { kind: "daily", times: ["08:00"], weekdays: [1] } })) as Id<"medications">;
    const nyDose = Date.parse("2026-11-02T13:00:00Z");
    await t.run(async (ctx) => {
      const med = (await ctx.db.get(id))!;
      await ctx.db.insert("doseLogs", { userId: med.userId, medicationId: id, dueAt: nyDose, status: "taken" });
    });
    // Off to Los Angeles, where 08:00 today hasn't come yet.
    await as.mutation(api.chat.setTimeZone, { timeZone: LA, utcOffsetMin: -480 });
    const laDose = Date.parse("2026-11-02T16:00:00Z");
    const logs = await t.run((ctx) => ctx.db.query("doseLogs").collect());
    expect(logs.map((l) => l.dueAt)).toEqual([laDose]);
    // The next reminder is next Monday, not 08:00 today in Los Angeles.
    const med = (await t.run((ctx) => ctx.db.get(id)))!;
    expect(new Date(med.nextAt!).toISOString()).toBe("2026-11-09T16:00:00.000Z");
  });
});
