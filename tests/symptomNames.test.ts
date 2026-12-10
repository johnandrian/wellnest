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

  test("older entries are renamed once, two on the same day become one, and journal notes follow", async () => {
    const t = setup();
    const { userId } = await createAppUser(t);
    await t.run(async (ctx) => {
      await ctx.db.insert("symptomEntries", { userId, date: TODAY, symptom: "tiredness", severity: 7, note: "all day", source: "manual" });
      await ctx.db.insert("symptomEntries", { userId, date: TODAY, symptom: "fatigue", severity: 3, source: "manual" });
      await ctx.db.insert("symptomEntries", { userId, date: TODAY, symptom: "headache", source: "manual" });
      await ctx.db.insert("symptomEntries", { userId, date: "2026-10-01", symptom: "tiredness", severity: 4, source: "manual" });
      await ctx.db.insert("journalNotes", { userId, date: TODAY, at: 1, text: "Wiped out", logged: [{ symptom: "tiredness", severity: 7 }] });
    });
    await t.mutation(internal.journal.mergeSymptomNames, {});
    await t.finishAllScheduledFunctions(() => vi.advanceTimersByTime(1));
    const rows = await t.run((ctx) => ctx.db.query("symptomEntries").collect());
    expect(rows.map((e) => [e.date, e.symptom, e.severity, e.note])).toEqual([
      [TODAY, "fatigue", 7, "all day"],
      [TODAY, "headache", undefined, undefined],
      ["2026-10-01", "fatigue", 4, undefined],
    ]);
    const [note] = await t.run((ctx) => ctx.db.query("journalNotes").collect());
    expect(note.logged).toEqual([{ symptom: "fatigue", severity: 7 }]);
  });
});
