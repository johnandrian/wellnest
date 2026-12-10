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
});
