// App/web entry points: send + list messages, user settings.
import { v } from "convex/values";
import { units, unitsOf } from "./lib/units";
import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, MutationCtx, query } from "./_generated/server";
import { DAILY_LIMIT, enqueueUserMessage } from "./pipeline";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { isTimed, localParts, nextDue, zonedTime } from "./lib/reminders";
import { language } from "./lib/language";
import { refreshSoon } from "./weather";
import { chatMessages, currentChatKey } from "./lib/chats";
import { appearance, TEXT_SIZES } from "./lib/appearance";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

export const send = mutation({
  // `voice`: asked with the mic (the app reads the reply aloud).
  args: { text: v.string(), imageId: v.optional(v.id("_storage")), voice: v.optional(v.boolean()) },
  handler: async (ctx, { text, imageId, voice }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    const trimmed = text.trim();
    if (!trimmed && !imageId) return { limited: false };
    // A photo must be this user's own unused upload (see claimUpload), and a real image.
    const upload = imageId
      ? await ctx.db.query("photoUploads").withIndex("by_storage", (q) => q.eq("storageId", imageId)).unique()
      : null;
    if (imageId) {
      const file = await ctx.db.system.get("_storage", imageId);
      if (!file || !upload || upload.userId !== userId || upload.messageId || upload.usedFor) {
        throw new Error("That photo didn't upload. Please try again.");
      }
      if (!file.contentType?.startsWith("image/") || file.size > MAX_IMAGE_BYTES) {
        throw new Error("Please send a JPEG or PNG photo under 8 MB.");
      }
    }
    const messageId = await enqueueUserMessage(ctx, userId, trimmed.slice(0, 4000), "app", !!voice, imageId);
    if (upload && messageId) await ctx.db.patch(upload._id, { messageId });
    return { limited: messageId === null, limit: DAILY_LIMIT };
  },
});

// The open chat's two newest messages, newest first, for Stop and Try again, which only ever apply to the last.
async function lastTwo(ctx: MutationCtx, user: Doc<"users">) {
  return await chatMessages(ctx, user, await currentChatKey(ctx, user)).order("desc").take(2);
}

// Stop: the reply still being written to the user's last message is dropped when it arrives. Anything the model
// already did on the way (a logged symptom, a reminder) stays.
export const stop = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    const user = userId ? await ctx.db.get(userId) : null;
    if (!user) throw new Error("Not signed in");
    const [last] = await lastTwo(ctx, user);
    if (last?.role === "user" && last.channel === "app" && !last.stopped) await ctx.db.patch(last._id, { stopped: true });
  },
});

// Try again: for a reply that failed (it's removed) or a message whose reply was stopped. Doesn't count toward the
// daily limit again.
export const retry = mutation({
  args: { id: v.id("messages") },
  handler: async (ctx, { id }) => {
    const userId = await getAuthUserId(ctx);
    const user = userId ? await ctx.db.get(userId) : null;
    if (!user) throw new Error("Not signed in");
    const [last, before] = await lastTwo(ctx, user);
    if (!last || last._id !== id) throw new Error("Only the last message can be tried again.");
    let asked = last;
    if (last.role === "assistant" && last.failed) {
      if (!before || before.role !== "user") throw new Error("Nothing to try again.");
      await ctx.db.delete(last._id);
      asked = before;
    } else if (!(last.role === "user" && last.stopped)) {
      throw new Error("Nothing to try again.");
    }
    const run = (asked.run ?? 0) + 1;
    await ctx.db.patch(asked._id, { stopped: undefined, run });
    await ctx.scheduler.runAfter(0, internal.pipeline.respond, { messageId: asked._id, run });
  },
});

// A one-time upload URL for a photo; the app then claims the stored file with claimUpload before sending.
export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    return await ctx.storage.generateUploadUrl();
  },
});

// Ties an uploaded file to its uploader, so nobody can send someone else's upload by its id.
export const claimUpload = mutation({
  args: { storageId: v.id("_storage") },
  handler: async (ctx, { storageId }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    const existing = await ctx.db.query("photoUploads").withIndex("by_storage", (q) => q.eq("storageId", storageId)).unique();
    if (existing) {
      if (existing.userId !== userId) throw new Error("Not found");
      return;
    }
    if (!(await ctx.db.system.get("_storage", storageId))) throw new Error("Not found");
    await ctx.db.insert("photoUploads", { userId, storageId });
  },
});

// The current chat's messages, including ones sent on Telegram.
export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    const user = userId ? await ctx.db.get(userId) : null;
    if (!user) return [];
    const messages = await chatMessages(ctx, user, await currentChatKey(ctx, user))
      .order("desc")
      .take(100);
    return await Promise.all(
      messages.reverse().map(async ({ embedding, image, ...m }) => ({
        ...m,
        imageUrl: image ? await ctx.storage.getUrl(image) : null,
      })),
    );
  },
});

export const me = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const user = await ctx.db.get(userId);
    if (!user || user.deleting) return null;
    return {
      email: user.email ?? null,
      language: user.language ?? "en",
      appearance: user.appearance ?? { theme: "system" as const, textSize: 1 },
      notifications: { reminders: user.notifications?.reminders ?? true, appointments: user.notifications?.appointments ?? true },
      onboarded: !!user.onboardedAt,
      toured: !!user.touredAt,
      name: user.profile?.name ?? null,
      focus: user.focus ?? [],
      checkins: user.checkins ?? true,
      weeklySummary: user.weeklySummary ?? true,
      flareForecast: user.flareForecast ?? true,
      airAlerts: user.airAlerts ?? true,
      units: unitsOf(user),
      location: user.location ?? "",
      // Where the saved location is, when the map knew: picks the emergency number (src/emergency.ts).
      country: user.locationPoint?.for === user.location ? (user.locationPoint?.country ?? null) : null,
      telegramLinked: !!user.telegramChatId,
    };
  },
});

// Start a fresh conversation (see users.chatClearedAt).
export const clear = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    await ctx.db.patch(userId, { chatClearedAt: Date.now(), analysisOfferedAt: undefined });
  },
});

export const setAppearance = mutation({
  args: { appearance },
  handler: async (ctx, { appearance }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    if (!TEXT_SIZES.includes(appearance.textSize)) throw new Error("Pick one of the text sizes.");
    await ctx.db.patch(userId, { appearance });
  },
});

export const setUnits = mutation({
  args: { units },
  handler: async (ctx, { units }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    await ctx.db.patch(userId, { units });
  },
});

export const setLanguage = mutation({
  args: { language },
  handler: async (ctx, { language }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    await ctx.db.patch(userId, { language });
  },
});

// The app reports its time zone on start, so medication reminders fire at local times.
export const setTimeZone = mutation({
  args: { timeZone: v.string(), utcOffsetMin: v.number() },
  handler: async (ctx, { timeZone, utcOffsetMin }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    const user = await ctx.db.get(userId);
    const zone = timeZone.slice(0, 64);
    const offset = Math.max(-14 * 60, Math.min(14 * 60, Math.round(utcOffsetMin)));
    if (user?.timeZone === zone && user.utcOffsetMin === offset) return;
    await ctx.db.patch(userId, { timeZone: zone, utcOffsetMin: offset });
    if ((user?.timeZone ?? "UTC") !== zone) await moveMedications(ctx, userId, user?.timeZone ?? "UTC", zone, offset);
  },
});

// Medications follow the person's time zone: ones added before the app knew it (on UTC, from Telegram) and ones on the
// zone they just left keep their clock times ("8:00 AM") in the new zone, and the next reminder moves with them.
const DAY_MS = 86_400_000;

export async function moveMedications(ctx: MutationCtx, userId: Id<"users">, from: string, timeZone: string, utcOffsetMin: number) {
  const meds = await ctx.db.query("medications").withIndex("by_user_and_active", (q) => q.eq("userId", userId)).take(100);
  for (const m of meds) {
    if (m.timeZone !== from && m.timeZone !== "UTC") continue;
    const patch: Partial<Doc<"medications">> = { timeZone, utcOffsetMin };
    if (m.active && isTimed(m.schedule) && m.schedule.kind === "daily") {
      // The last two days' answers move with their doses: the 8 AM dose answered this morning is still the 8 AM dose
      // in the new zone, so it doesn't show again as unanswered or remind a second time.
      const now = Date.now();
      const logs = await ctx.db
        .query("doseLogs")
        .withIndex("by_medication_and_due", (q) => q.eq("medicationId", m._id).gte("dueAt", now - 2 * DAY_MS))
        .take(100);
      const taken = new Set(logs.map((l) => l.dueAt));
      for (const l of logs) {
        const { date, time } = localParts(l.dueAt, m.timeZone, m.utcOffsetMin);
        const [y, mo, d] = date.split("-").map(Number);
        const dueAt = zonedTime(y, mo - 1, d, time, timeZone, utcOffsetMin);
        if (dueAt === l.dueAt || taken.has(dueAt)) continue;
        taken.delete(l.dueAt);
        taken.add(dueAt);
        await ctx.db.patch(l._id, { dueAt });
      }
      if (m.jobId) await ctx.scheduler.cancel(m.jobId);
      let at = nextDue(m.schedule, now, timeZone, utcOffsetMin);
      for (let i = 0; i < 20 && taken.has(at); i++) at = nextDue(m.schedule, at, timeZone, utcOffsetMin);
      // A course that ends before the next dose gets no more reminders.
      if (m.endsAt !== undefined && at > m.endsAt) {
        patch.nextAt = undefined;
        patch.jobId = undefined;
      } else {
        patch.nextAt = at;
        patch.jobId = await ctx.scheduler.runAt(at, internal.reminders.fire, { id: m._id, dueAt: at });
      }
    }
    await ctx.db.patch(m._id, patch);
  }
}

export const setLocation = mutation({
  args: { location: v.string() },
  handler: async (ctx, { location }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    const trimmed = location.trim().slice(0, 200);
    await ctx.db.patch(userId, { location: trimmed || undefined });
    if (trimmed) await refreshSoon(ctx, userId);
  },
});
