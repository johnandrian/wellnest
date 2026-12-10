// Questions to ask at an appointment: the model reads what changed since the user's last visit (symptoms, trackers,
// check-ins, medication changes and side effects, patterns) and suggests a few specific questions, saved on the
// visit. Made from the Visits tab, and automatically with the 2-hour reminder when there are none yet.
import { v } from "convex/values";
import { unitsOf } from "./lib/units";
import { getAuthUserId } from "@convex-dev/auth/server";
import { action, ActionCtx, internalAction, internalMutation, internalQuery, mutation, query, QueryCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { Doc, Id } from "./_generated/dataModel";
import { complete, CORE_MODEL } from "./lib/cortex";
import { journalText } from "./lib/journal";
import { painAsEntries, trackersText } from "./lib/trackers";
import { dateList, findPatterns, groupPatterns, labEffects, medEffects, shiftDate, sliceInputs } from "./lib/insights";
import { groupText, labEffectText, medEffectText } from "./lib/insightsText";
import { LANGUAGES, langOf } from "./lib/language";
import { localToday } from "./journal";
import { gatherInputs, labPoints, medChanges } from "./insights";
import { recentUse } from "./medications";

const DAY_MS = 86_400_000;
const DEFAULT_DAYS = 60;
const MAX_DAYS = 120;
export const MAX_QUESTIONS = 6;
// The whole list, the user's own included.
const MAX_LIST = 12;

const PROMPT = `You help a patient get ready for a medical appointment. From their records since their last visit, write 3 to 6 short questions they could ask the clinician.
- Each question must point at something specific in the records: a symptom that got worse or keeps coming back, a pattern, a medication change or side effect, a missed dose streak, a goal that isn't working.
- Write them in the first person, the way the patient would ask ("My headaches went from 2 to 5 days a week since March. What could be behind that?").
- Never diagnose or suggest a treatment yourself. Don't repeat questions already in their own notes.
- Reply with only a JSON array of strings.`;

// The visit before this one that took place: with the same clinician when the appointment has one (none if they
// haven't been seen before), so a blood draw last week isn't "the last visit" for a specialist.
async function lastVisit(ctx: QueryCtx, visit: Doc<"visits">) {
  const done = (
    await ctx.db
      .query("visits")
      .withIndex("by_user_and_start", (q) => q.eq("userId", visit.userId).lt("startsAt", visit.startsAt))
      .order("desc")
      .take(20)
  ).filter((r) => r.status === "done");
  return visit.clinicianId ? done.find((r) => r.clinicianId === visit.clinicianId) : done[0];
}

// What the questions are written from. null when the visit isn't the user's or is over.
export const context = internalQuery({
  args: { id: v.id("visits"), userId: v.optional(v.id("users")) },
  handler: async (ctx, { id, userId }) => {
    const visit = await ctx.db.get(id);
    if (!visit || (userId && visit.userId !== userId) || visit.status !== "upcoming") return null;
    const user = await ctx.db.get(visit.userId);
    const today = localToday(user);
    const last = await lastVisit(ctx, visit);
    // Since the last visit (up to MAX_DAYS before this one), and always at least the last two weeks.
    const sinceMs = last ? Math.max(last.startsAt, visit.startsAt - MAX_DAYS * DAY_MS) : visit.startsAt - DEFAULT_DAYS * DAY_MS;
    const sinceDate = new Date(sinceMs).toISOString().slice(0, 10);
    const from = sinceDate < shiftDate(today, -14) ? sinceDate : shiftDate(today, -14);
    // Two weeks more for medication before/after.
    const input = await gatherInputs(ctx, visit.userId, shiftDate(from, -14), today, { doses: true });
    const recent = sliceInputs(input, from);
    const meds = await ctx.db.query("medications").withIndex("by_user_and_active", (q) => q.eq("userId", visit.userId)).take(100);
    const sideEffects = (await ctx.db.query("sideEffects").withIndex("by_user", (q) => q.eq("userId", visit.userId)).take(200)).filter((e) => e.date >= from);
    const changes = await medChanges(ctx, visit.userId, from);
    const clinician = visit.clinicianId ? (await ctx.db.get(visit.clinicianId))?.name : undefined;
    const facts = (await ctx.db.query("memoryFacts").withIndex("by_user", (q) => q.eq("userId", visit.userId)).take(50)).map((f) => f.text);
    const medName = new Map(meds.map((m) => [m._id, m.name]));
    const text = [
      `Appointment: ${visit.title} (${visit.kind.replace("_", " ")}${clinician ? ` with ${clinician}` : ""}) on ${new Date(visit.startsAt).toISOString().slice(0, 10)}.`,
      last ? `Last visit: ${last.title} on ${new Date(last.startsAt).toISOString().slice(0, 10)}${last.notes ? `. Their notes from it: ${last.notes}` : ""}.` : `Records from the last ${DEFAULT_DAYS} days.`,
      // What was asked last time and the answers, so a follow-up question can build on them.
      last?.answers?.some(Boolean) &&
        `Asked at the last visit: ${(last.questions ?? []).flatMap((q, i) => (last.answers?.[i] ? [`${q} Answer: ${last.answers[i]}`] : [])).join(" | ")}`,
      visit.prep && `Their own notes and questions for this visit (don't repeat these): ${visit.prep}`,
      visit.mine?.length && `Questions they wrote themselves, which stay on the list (don't repeat these): ${visit.mine.join(" | ")}`,
      facts.length && `Health facts: ${facts.join("; ")}`,
      meds.length && `Medications: ${meds.map((m) => `${m.name}${m.dose ? ` ${m.dose}` : ""}${m.active ? "" : " (stopped)"}`).join("; ")}`,
      changes.length && `Medication changes: ${changes.map((c) => `${c.date} ${c.kind === "started" ? "started" : "dose changed"} ${c.name}${c.note ? ` (${c.note})` : ""}`).join("; ")}`,
      sideEffects.length && `Side effects: ${sideEffects.map((e) => `${e.date} ${medName.get(e.medicationId) ?? ""}: ${e.effect}${e.severity !== undefined ? ` ${e.severity}/10` : ""}`).join("; ")}`,
      journalText([...recent.entries, ...painAsEntries(recent.trackers)], recent.health, recent.daily),
      trackersText(recent.trackers, user?.peakFlowBest),
      ...groupPatterns(findPatterns(recent, dateList(from, today), 12)).map((g) => `Pattern: ${groupText(g, "en", unitsOf(user))}`),
      ...new Set(medEffects(input, changes, dateList(shiftDate(from, -14), today), today).map((e) => `Medication before/after: ${medEffectText(e, "en", unitsOf(user))}`)),
      ...labEffects(await labPoints(ctx, visit.userId, shiftDate(today, -365 - 180)), await medChanges(ctx, visit.userId, shiftDate(today, -365))).map(
        (e) => `Lab result before/after a medication change: ${labEffectText(e, "en", unitsOf(user))}`,
      ),
    ]
      .filter(Boolean)
      .join("\n\n");
    return { userId: visit.userId, language: LANGUAGES[langOf(user)].english, text };
  },
});

// Visits → Prep's "Since your last visit": what changed, worked out from the logs, and what the checklist can tick by
// itself (days logged this week, a visit summary made for this appointment). `now` comes from the app.
export const since = query({
  args: { id: v.id("visits"), now: v.number() },
  handler: async (ctx, { id, now }) => {
    const userId = await getAuthUserId(ctx);
    const visit = await ctx.db.get(id);
    if (!userId || !visit || visit.userId !== userId) return null;
    const user = await ctx.db.get(userId);
    const today = localToday(user, now);
    const last = await lastVisit(ctx, visit);
    // From the local day of the last visit (at most MAX_DAYS back), else the last DEFAULT_DAYS; always at least the
    // last two weeks, like the suggested questions. `sinceLast`: the window starts at that visit.
    const lastDay = last ? localToday(user, last.startsAt) : null;
    const floor = shiftDate(today, -MAX_DAYS);
    const start = lastDay ? (lastDay < floor ? floor : lastDay) : shiftDate(today, -DEFAULT_DAYS);
    const twoWeeks = shiftDate(today, -14);
    const from = start < twoWeeks ? start : twoWeeks;
    const input = await gatherInputs(ctx, userId, from, today, { doses: true });
    // Any check-in, symptom, or tracker entry counts as a day logged.
    const week = shiftDate(today, -6);
    const logged = new Set([...input.entries, ...input.trackers, ...input.daily].map((x) => x.date).filter((d) => d >= week)).size;
    const meds = (await ctx.db.query("medications").withIndex("by_user_and_active", (q) => q.eq("userId", userId)).take(100)).filter((m) => m.active);
    const use = [];
    for (const m of meds) {
      const u = await recentUse(ctx, m, now);
      if (u) use.push({ name: m.name, ...u });
    }
    const recent = sliceInputs(input, from);
    const [group] = groupPatterns(findPatterns(recent, dateList(from, today), 12));
    const summaries = await ctx.db.query("visitSummaries").withIndex("by_user", (q) => q.eq("userId", userId)).order("desc").take(50);
    return {
      from,
      last: last ? { title: last.title, startsAt: last.startsAt } : null,
      sinceLast: !!lastDay && from === lastDay,
      logged,
      changes: (await medChanges(ctx, userId, from)).map(({ name, kind, date }) => ({ name, kind, date })).sort((a, b) => (a.date < b.date ? 1 : -1)),
      use,
      pattern: group ? groupText(group, langOf(user), unitsOf(user)) : null,
      summary: summaries.some((r) => r.visitId === id && r.status === "ready"),
    };
  },
});

// The model's answer -> clean questions. Tolerates a code fence or words around the JSON.
export function parseQuestions(content: string | null): string[] {
  const m = content?.match(/\[[\s\S]*\]/);
  if (!m) return [];
  try {
    const arr = JSON.parse(m[0]);
    return Array.isArray(arr)
      ? arr.filter((q): q is string => typeof q === "string").map((q) => q.trim().slice(0, 300)).filter(Boolean).slice(0, MAX_QUESTIONS)
      : [];
  } catch {
    return [];
  }
}

// `changed`: false when the model came back with the same questions, so the app can say so instead of doing nothing.
async function write(ctx: ActionCtx, id: Id<"visits">, userId?: Id<"users">): Promise<{ questions: string[]; changed: boolean }> {
  const c = await ctx.runQuery(internal.questions.context, { id, userId });
  if (!c) throw new Error("That appointment isn't coming up.");
  const { content } = await complete({
    model: CORE_MODEL(),
    messages: [
      { role: "system", content: `${PROMPT}\nWrite them in ${c.language}.` },
      { role: "user", content: c.text },
    ],
    maxTokens: 600,
  });
  const questions = parseQuestions(content);
  if (!questions.length) throw new Error("Couldn't write questions this time. Please try again.");
  return await ctx.runMutation(internal.questions.save, { id, questions });
}

// The Visits tab's "Suggest questions" button.
export const suggest = action({
  args: { id: v.id("visits") },
  handler: async (ctx, { id }): Promise<{ questions: string[]; changed: boolean }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    return write(ctx, id, userId);
  },
});

// With the 2-hour reminder (convex/visits.ts), when the visit has no questions yet. Failures are only logged.
export const writeForReminder = internalAction({
  args: { id: v.id("visits") },
  handler: async (ctx, { id }) => {
    await write(ctx, id).catch((e) => console.error("visit questions failed", e));
  },
});

// New suggestions replace the old ones; the user's own questions stay first, in their order.
export const save = internalMutation({
  args: { id: v.id("visits"), questions: v.array(v.string()) },
  handler: async (ctx, { id, questions }) => {
    const visit = await ctx.db.get(id);
    if (!visit) return { questions: [], changed: false };
    const mine = (visit.questions ?? []).filter((q) => visit.mine?.includes(q));
    const key = (q: string) => q.trim().toLowerCase();
    const suggested = questions.filter((q) => !mine.some((m) => key(m) === key(q)));
    const next = [...mine, ...suggested].slice(0, MAX_LIST);
    // Changed if anything differs, order included (the first 3 are the ones the dashboard shows).
    const old = visit.questions ?? [];
    const changed = next.length !== old.length || next.some((q, i) => key(q) !== key(old[i]));
    // Answers stay with the questions that stay (the user's own, after a visit was reopened).
    const said = new Map(old.map((q, i) => [q, visit.answers?.[i] ?? ""]));
    const answers = next.map((q) => said.get(q) ?? "");
    await ctx.db.patch(id, { questions: next, answers: answers.some(Boolean) ? answers : undefined });
    return { questions: next, changed };
  },
});

// "Add my question": the user's own, at the end of the list, kept when new ones are suggested.
export const add = mutation({
  args: { id: v.id("visits"), text: v.string() },
  handler: async (ctx, { id, text }) => {
    const userId = await getAuthUserId(ctx);
    const visit = await ctx.db.get(id);
    if (!userId || !visit || visit.userId !== userId) throw new Error("Not found");
    const q = text.trim().replace(/\s+/g, " ").slice(0, 300);
    if (!q) throw new Error("Write the question first.");
    const questions = visit.questions ?? [];
    if (questions.some((x) => x.toLowerCase() === q.toLowerCase())) throw new Error("That question is already on the list.");
    if (questions.length >= MAX_LIST) throw new Error(`Up to ${MAX_LIST} questions. Remove one first.`);
    await ctx.db.patch(id, { questions: [...questions, q], mine: [...(visit.mine ?? []), q] });
  },
});

// After the visit: what the clinician said to one question.
export const answer = mutation({
  args: { id: v.id("visits"), index: v.number(), text: v.string() },
  handler: async (ctx, { id, index, text }) => {
    const userId = await getAuthUserId(ctx);
    const visit = await ctx.db.get(id);
    if (!userId || !visit || visit.userId !== userId) throw new Error("Not found");
    const count = visit.questions?.length ?? 0;
    if (!Number.isInteger(index) || index < 0 || index >= count) throw new Error("That question isn't on the list.");
    const answers = Array.from({ length: count }, (_, i) => visit.answers?.[i] ?? "");
    answers[index] = text.trim().slice(0, 2000);
    await ctx.db.patch(id, { answers: answers.some(Boolean) ? answers : undefined });
  },
});

// Drop one suggestion the user doesn't want.
export const remove = mutation({
  args: { id: v.id("visits"), index: v.number() },
  handler: async (ctx, { id, index }) => {
    const userId = await getAuthUserId(ctx);
    const visit = await ctx.db.get(id);
    if (!userId || !visit || visit.userId !== userId) throw new Error("Not found");
    const gone = visit.questions?.[index];
    const questions = (visit.questions ?? []).filter((_, i) => i !== index);
    const mine = (visit.mine ?? []).filter((q) => q !== gone);
    const answers = (visit.answers ?? []).filter((_, i) => i !== index);
    await ctx.db.patch(id, { questions: questions.length ? questions : undefined, mine: mine.length ? mine : undefined, answers: answers.some(Boolean) ? answers : undefined });
  },
});

// Move one question up a place, so the user picks which come first: the first 3 are the ones shown on the dashboard.
export const move = mutation({
  args: { id: v.id("visits"), index: v.number() },
  handler: async (ctx, { id, index }) => {
    const userId = await getAuthUserId(ctx);
    const visit = await ctx.db.get(id);
    if (!userId || !visit || visit.userId !== userId) throw new Error("Not found");
    const questions = [...(visit.questions ?? [])];
    if (!Number.isInteger(index) || index < 1 || index >= questions.length) return;
    [questions[index - 1], questions[index]] = [questions[index], questions[index - 1]];
    const answers = visit.answers && Array.from({ length: questions.length }, (_, i) => visit.answers?.[i] ?? "");
    if (answers) [answers[index - 1], answers[index]] = [answers[index], answers[index - 1]];
    await ctx.db.patch(id, { questions, ...(answers && { answers }) });
  },
});
