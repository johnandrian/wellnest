// The same word for the same symptom (convex/lib/journal.ts normalizeSymptom, convex/journal.ts mergeSymptomNames).
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { internal } from "../convex/_generated/api";
import { normalizeSymptom } from "../convex/lib/journal";
import { createAppUser, setEnv, setup } from "./helpers";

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

describe("same symptom, same name", () => {
  test("words for the same symptom group together, in each language", () => {
    expect(normalizeSymptom("Tiredness")).toBe("fatigue");
    expect(normalizeSymptom("Fatigue")).toBe("fatigue");
    expect(normalizeSymptom("Tummy ache")).toBe("stomach ache");
    expect(normalizeSymptom("Fatiga")).toBe("cansancio");
    expect(normalizeSymptom("Κόπωση")).toBe("κούραση");
    expect(normalizeSymptom("疲倦")).toBe("疲劳");
    expect(normalizeSymptom("Headaches")).toBe("headache");
  });

  test("older entries are renamed once", async () => {
    const t = setup();
    const { userId } = await createAppUser(t);
    await t.run(async (ctx) => {
      for (const symptom of ["tiredness", "fatigue", "headache"]) await ctx.db.insert("symptomEntries", { userId, date: TODAY, symptom, source: "manual" });
    });
    await t.mutation(internal.journal.mergeSymptomNames, {});
    await t.finishAllScheduledFunctions(() => vi.advanceTimersByTime(1));
    const names = (await t.run((ctx) => ctx.db.query("symptomEntries").collect())).map((e) => e.symptom);
    expect(names).toEqual(["fatigue", "fatigue", "headache"]);
  });
});
