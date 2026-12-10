// Condition trackers (convex/lib/trackers.ts): pain / CRPS, asthma (with a personal-best peak flow), seizures, and
// glucose readings (stored in mg/dL), plus the vitals: blood pressure, weight (kg), and temperature (°C), and period
// days (merged with the phone's health data by withLoggedPeriods).
// Several entries a day are fine, on any day up to today, and each can be changed later. Logged from the Journal tab
// or by the model (log_condition_event), charted in the
// Journal tab, and included in visit summaries, reports and the model's journal reads. Pain feeds the journal's
// patterns as the "pain" symptom.
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { internalMutation, internalQuery, mutation, MutationCtx, query, QueryCtx } from "./_generated/server";
import { Id } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import {
  asthmaDetails,
  AsthmaDetails,
  bpDetails,
  BpDetails,
  cleanAsthma,
  cleanBp,
  cleanGlucose,
  cleanPain,
  cleanPeriod,
  cleanSeizure,
  cleanTemperature,
  cleanWeight,
  periodDetails,
  PeriodDetails,
  temperatureDetails,
  TemperatureDetails,
  weightDetails,
  WeightDetails,
  glucoseDetails,
  GlucoseDetails,
  painDetails,
  PainDetails,
  seizureDetails,
  SeizureDetails,
  tracker,
  Tracker,
  TrackerEntry,
} from "./lib/trackers";
import { isDate } from "./lib/health";
import { localToday } from "./journal";

const MAX_PER_DAY = 50;

type AddArgs = {
  tracker: Tracker;
  date?: string;
  at?: number;
  pain?: Partial<PainDetails>;
  asthma?: Partial<AsthmaDetails>;
  seizure?: Partial<SeizureDetails>;
  glucose?: Partial<GlucoseDetails>;
  bp?: Partial<BpDetails>;
  weight?: Partial<WeightDetails>;
  temperature?: Partial<TemperatureDetails>;
  period?: Partial<PeriodDetails>;
  note?: string;
};

// Each cleaner returns the stored details or an error to show.
const check = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === "object" && "error" in r) throw new Error(r.error);
  return r as T;
};

// One tracker's details, checked, as they're stored.
function cleaned(a: AddArgs) {
  if (a.tracker === "pain") {
    const pain = cleanPain(a.pain ?? {});
    if ("error" in pain) throw new Error(pain.error);
    return { pain };
  }
  if (a.tracker === "asthma") {
    const asthma = cleanAsthma(a.asthma ?? {});
    if ("error" in asthma) throw new Error(asthma.error);
    return { asthma };
  }
  if (a.tracker === "glucose") {
    const glucose = cleanGlucose(a.glucose ?? {});
    if ("error" in glucose) throw new Error(glucose.error);
    return { glucose };
  }
  if (a.tracker === "bp") return { bp: check(cleanBp(a.bp ?? {})) };
  if (a.tracker === "weight") return { weight: check(cleanWeight(a.weight ?? {})) };
  if (a.tracker === "temperature") return { temperature: check(cleanTemperature(a.temperature ?? {})) };
  if (a.tracker === "period") return { period: cleanPeriod(a.period ?? {}) };
  return { seizure: cleanSeizure(a.seizure ?? {}) };
}

async function addEntry(ctx: MutationCtx, userId: Id<"users">, a: AddArgs, source: "manual" | "chat") {
  const user = await ctx.db.get(userId);
  const today = localToday(user);
  const date = a.date && isDate(a.date) && a.date <= today ? a.date : today;
  const sameDay = await ctx.db.query("trackerEntries").withIndex("by_user_and_date", (q) => q.eq("userId", userId).eq("date", date)).take(MAX_PER_DAY);
  if (sameDay.length >= MAX_PER_DAY) throw new Error(`That day already has ${MAX_PER_DAY} entries.`);
  const base = { userId, date, at: a.at && a.at <= Date.now() + 60_000 ? a.at : Date.now(), tracker: a.tracker, note: a.note?.trim().slice(0, 500) || undefined, source };
  if (a.tracker === "pain") {
    const pain = cleanPain(a.pain ?? {});
    if ("error" in pain) throw new Error(pain.error);
    return { id: await ctx.db.insert("trackerEntries", { ...base, pain }), date };
  }
  if (a.tracker === "asthma") {
    const asthma = cleanAsthma(a.asthma ?? {});
    if ("error" in asthma) throw new Error(asthma.error);
    return { id: await ctx.db.insert("trackerEntries", { ...base, asthma }), date };
  }
  if (a.tracker === "glucose") {
    const glucose = cleanGlucose(a.glucose ?? {});
    if ("error" in glucose) throw new Error(glucose.error);
    const id = await ctx.db.insert("trackerEntries", { ...base, glucose });
    // A very low or very high reading goes to the Action Inbox right away (convex/agentScan.ts).
    await ctx.scheduler.runAfter(0, internal.agentScan.afterGlucose, { userId });
    return { id, date };
  }
  // Seizures and the vitals: cleaned the same way as when they're changed.
  return { id: await ctx.db.insert("trackerEntries", { ...base, ...cleaned(a) }), date };
}

export const add = mutation({
  args: {
    tracker,
    date: v.optional(v.string()),
    at: v.optional(v.number()),
    pain: v.optional(painDetails),
    asthma: v.optional(asthmaDetails),
    seizure: v.optional(seizureDetails),
    glucose: v.optional(glucoseDetails),
    bp: v.optional(bpDetails),
    weight: v.optional(weightDetails),
    temperature: v.optional(temperatureDetails),
    period: v.optional(periodDetails),
    note: v.optional(v.string()),
  },
  handler: async (ctx, a) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    return (await addEntry(ctx, userId, a, "manual")).id;
  },
});

// Changing an entry from the Journal tab: its day and time, note, and details (all replaced, as the form sends them).
export const update = mutation({
  args: {
    id: v.id("trackerEntries"),
    date: v.string(),
    at: v.number(),
    pain: v.optional(painDetails),
    asthma: v.optional(asthmaDetails),
    seizure: v.optional(seizureDetails),
    glucose: v.optional(glucoseDetails),
    bp: v.optional(bpDetails),
    weight: v.optional(weightDetails),
    temperature: v.optional(temperatureDetails),
    period: v.optional(periodDetails),
    note: v.optional(v.string()),
  },
  handler: async (ctx, { id, date, at, note, ...details }) => {
    const userId = await getAuthUserId(ctx);
    const row = await ctx.db.get(id);
    if (!userId || !row || row.userId !== userId) throw new Error("Not found");
    const today = localToday(await ctx.db.get(userId));
    if (!isDate(date) || date > today || at > Date.now() + 60_000) throw new Error("Pick a day and time up to now.");
    const fields = cleaned({ tracker: row.tracker, ...details });
    await ctx.db.patch(id, { date, at, note: note?.trim().slice(0, 500) || undefined, pain: undefined, asthma: undefined, seizure: undefined, glucose: undefined, bp: undefined, weight: undefined, temperature: undefined, period: undefined, ...fields });
    if (row.tracker === "glucose") await ctx.scheduler.runAfter(0, internal.agentScan.afterGlucose, { userId });
  },
});

export const remove = mutation({
  args: { id: v.id("trackerEntries") },
  handler: async (ctx, { id }) => {
    const userId = await getAuthUserId(ctx);
    const row = await ctx.db.get(id);
    if (!userId || !row || row.userId !== userId) throw new Error("Not found");
    await ctx.db.delete(id);
  },
});

export const setPeakFlowBest = mutation({
  args: { value: v.union(v.number(), v.null()) },
  handler: async (ctx, { value }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    if (value !== null && !(value >= 50 && value <= 900)) throw new Error("Peak flow is usually between 50 and 900 L/min.");
    await ctx.db.patch(userId, { peakFlowBest: value ?? undefined });
  },
});

export async function trackersSince(ctx: QueryCtx, userId: Id<"users">, since: string): Promise<TrackerEntry[]> {
  const rows = await ctx.db.query("trackerEntries").withIndex("by_user_and_date", (q) => q.eq("userId", userId).gte("date", since)).take(1000);
  return rows
    .map(({ date, at, tracker, pain, asthma, seizure, glucose, bp, weight, temperature, period, note }) => (
      { date, at, tracker, pain, asthma, seizure, glucose, bp, weight, temperature, period, note }
    ))
    .sort((a, b) => a.at - b.at);
}

export const since = internalQuery({
  args: { userId: v.id("users"), since: v.string() },
  handler: async (ctx, { userId, since }) => ({
    entries: await trackersSince(ctx, userId, since),
    peakFlowBest: (await ctx.db.get(userId))?.peakFlowBest,
  }),
});

// The Journal tab's tracker charts and lists. `since` comes from the app.
export const view = query({
  args: { since: v.string() },
  handler: async (ctx, { since }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId || !isDate(since)) return null;
    const user = await ctx.db.get(userId);
    const rows = await ctx.db.query("trackerEntries").withIndex("by_user_and_date", (q) => q.eq("userId", userId).gte("date", since)).take(1000);
    const of = (t: Tracker) => rows.filter((r) => r.tracker === t).sort((a, b) => b.at - a.at);
    return {
      peakFlowBest: user?.peakFlowBest ?? null,
      pain: of("pain").map((r) => ({ _id: r._id, date: r.date, at: r.at, note: r.note ?? null, ...r.pain! })),
      asthma: of("asthma").map((r) => ({ _id: r._id, date: r.date, at: r.at, note: r.note ?? null, ...r.asthma! })),
      seizure: of("seizure").map((r) => ({ _id: r._id, date: r.date, at: r.at, note: r.note ?? null, ...r.seizure! })),
      glucose: of("glucose").map((r) => ({ _id: r._id, date: r.date, at: r.at, note: r.note ?? null, ...r.glucose! })),
      bp: of("bp").map((r) => ({ _id: r._id, date: r.date, at: r.at, note: r.note ?? null, ...r.bp! })),
      weight: of("weight").map((r) => ({ _id: r._id, date: r.date, at: r.at, note: r.note ?? null, ...r.weight! })),
      temperature: of("temperature").map((r) => ({ _id: r._id, date: r.date, at: r.at, note: r.note ?? null, ...r.temperature! })),
      period: of("period").map((r) => ({ _id: r._id, date: r.date, at: r.at, note: r.note ?? null, ...r.period! })),
    };
  },
});

// The model's log_condition_event tool.
export const fromChat = internalMutation({
  args: {
    userId: v.id("users"),
    tracker,
    date: v.optional(v.string()),
    pain: v.optional(v.any()),
    asthma: v.optional(v.any()),
    seizure: v.optional(v.any()),
    glucose: v.optional(v.any()),
    bp: v.optional(v.any()),
    weight: v.optional(v.any()),
    temperature: v.optional(v.any()),
    period: v.optional(v.any()),
    note: v.optional(v.string()),
  },
  handler: async (ctx, { userId, ...a }) => {
    try {
      const { date } = await addEntry(ctx, userId, a, "chat");
      return `Logged a ${a.tracker} entry for ${date}. The user can see it in the Journal tab.`;
    } catch (e) {
      return `Tool error: ${(e as Error).message}`;
    }
  },
});

// ---------- Pain in the daily check-in ("How's today?") ----------
// For people who track pain (it's one of their focuses, or they logged it in the last 30 days), the check-in card has
// a 0-10 pain row. It writes the same pain entries as the Pain tracker, one per day from the card, and can copy where
// it hurt and what it felt like from the last entry, so a usual day is one tap.
const PAIN_LOOKBACK_DAYS = 30;
const daysBefore = (date: string, n: number) => new Date(Date.parse(`${date}T12:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);

// `date` is the phone's today; a date past the server's today (a time zone not synced yet) becomes the server's, the
// same day addEntry saves to, so the card reads the entry it wrote.
async function painState(ctx: QueryCtx, userId: Id<"users">, asked: string) {
  const user = await ctx.db.get(userId);
  const serverToday = localToday(user);
  const date = isDate(asked) && asked <= serverToday ? asked : serverToday;
  // Pain entries only, read newest first through every tracker's entries (up to a cap), so frequent glucose or blood
  // pressure readings don't push older pain out of view.
  const recent = [];
  let scanned = 0;
  for await (const e of ctx.db
    .query("trackerEntries")
    .withIndex("by_user_and_date", (q) => q.eq("userId", userId).gte("date", daysBefore(date, PAIN_LOOKBACK_DAYS)).lte("date", date))
    .order("desc")) {
    if (e.pain) recent.push(e);
    if (++scanned >= 3000) break;
  }
  if (!user?.focus?.includes("pain") && !recent.length) return null;
  const today = recent.filter((e) => e.date === date).sort((a, b) => b.at - a.at);
  const last = recent.find((e) => e.date < date && (e.pain!.locations.length || e.pain!.types.length));
  return { date, today, last: last ? { locations: last.pain!.locations, types: last.pain!.types } : null };
}

export const checkinPain = query({
  args: { date: v.string() },
  handler: async (ctx, { date }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId || !isDate(date)) return null;
    const state = await painState(ctx, userId, date);
    if (!state) return null;
    const [latest] = state.today;
    return {
      severity: latest ? latest.pain!.severity : null,
      // Where and how today's pain was, if the latest entry says.
      locations: latest?.pain!.locations ?? [],
      types: latest?.pain!.types ?? [],
      last: state.last,
    };
  },
});

// A tap on the card's pain row: changes today's latest pain entry if there is one, or adds one. `sameAsLast` copies
// where it hurt and what it felt like from the last day that said.
export const logCheckinPain = mutation({
  args: { date: v.string(), severity: v.number(), sameAsLast: v.optional(v.boolean()) },
  handler: async (ctx, { date, severity, sameAsLast }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    const state = await painState(ctx, userId, date);
    const [latest] = state?.today ?? [];
    const copied = sameAsLast && state?.last ? state.last : null;
    if (latest) {
      const pain = cleanPain({ ...latest.pain!, severity, ...(copied ?? {}) });
      if ("error" in pain) throw new Error(pain.error);
      await ctx.db.patch(latest._id, { pain });
      return latest._id;
    }
    return (await addEntry(ctx, userId, { tracker: "pain", date: state?.date ?? date, pain: { severity, locations: copied?.locations ?? [], types: copied?.types ?? [] } }, "manual")).id;
  },
});
