// Today's doses (convex/reminders.ts `today`), on the Medications tab and the dashboard: each due dose with Taken and
// Skip (Taken late once it's more than an hour past due, Snooze before it's answered), and each as-needed medication
// with "Took one" and what was taken today. Answers can be changed; an as-needed dose can be removed with Undo.
// As needed: when the last one was, a check before one too soon or one too many (the medication's limits), and
// "What for?" after it's logged. A skipped dose asks why. Both reasons feed patterns and visit prep.
import { useEffect, useState } from "react";
import { ActivityIndicator, Text, TextInput, View } from "react-native";
import { useMutation, useQuery } from "convex/react";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { Tap } from "./Tap";
import { Enter } from "./Motion";
import { Icon } from "./Icon";
import { colors, radius, themed, tint, TOUCH, ui } from "./theme";
import type { Strings } from "./i18n";
import { confirmAsk, errorText, removeWithUndo, showToast, useHidden } from "./feedback";
import { formatTime } from "./format";
import { dayBounds } from "./medSchedule";
import { useOfflineSend } from "./offline";

const LATE_MS = 60 * 60_000;
const HOUR_MS = 3_600_000;
// "What for?" stays open this long after "Took one".
const ASK_MS = 15 * 60_000;
const SKIP_REASONS = ["forgot", "sideEffects", "ranOut", "feltFine", "doctor"] as const;
const skipLabel = (r: string, s: Strings) => ((SKIP_REASONS as readonly string[]).includes(r) ? s[`skip_${r as (typeof SKIP_REASONS)[number]}`] : r);

export function TodayDoses({ s, compact }: { s: Strings; compact?: boolean }) {
  // The day is fixed when the card mounts; reopening the tab tomorrow shows tomorrow.
  const [{ from, to }] = useState(() => dayBounds());
  const today = useQuery(api.reminders.today, { from, to });
  // Taken, Skip, and Took one still work offline (./offline.tsx).
  const send = useOfflineSend();
  const snooze = useMutation(api.reminders.snooze);
  const unmark = useMutation(api.reminders.unmark);
  const setReason = useMutation(api.reminders.setReason);
  const isHidden = useHidden();
  const [error, setError] = useState<string | null>(null);
  // Redrawn every minute, so "OK again after" and the 24-hour count stay current on a screen left open.
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, []);
  const now = Date.now();

  if (today === undefined) return <ActivityIndicator color={colors.primary} />;
  if (!today || (!today.doses.length && !today.asNeeded.length)) return compact ? null : <Text style={styles.empty}>{s.todayNone}</Text>;

  const run = (fn: () => Promise<unknown>, done?: string) => {
    setError(null);
    fn().then(
      (r) => done && r !== "queued" && showToast(done),
      (e) => setError(errorText(e)),
    );
  };
  const taken = today.doses.filter((d) => d.status === "taken").length;
  const why = (medicationId: Id<"medications">, dueAt: number, reason: string) => run(() => setReason({ medicationId, dueAt, reason }));
  // "Last one at 9:40 AM", "yesterday at 10:15 PM".
  const when = (at: number) => (at < dayStart(now) ? s.prnYesterday : s.prnAtTime).replace("{time}", formatTime(at, s));
  const takeOne = async (m: NonNullable<typeof today>["asNeeded"][number]) => {
    const now = Date.now();
    const last = m.recent.length ? Math.max(...m.recent) : null;
    const in24 = m.recent.filter((at) => at > now - 24 * HOUR_MS).length;
    if (m.minHours && last !== null && now - last < m.minHours * HOUR_MS) {
      const next = formatTime(last + m.minHours * HOUR_MS, s);
      const ok = await confirmAsk({ title: s.prnTooSoonTitle.replace("{name}", m.name), message: s.prnTooSoonBody.replace("{time}", formatTime(last, s)).replace("{n}", String(m.minHours)).replace("{next}", next), ok: s.prnLogAnyway, cancel: s.cancel });
      if (!ok) return;
    } else if (m.maxPerDay && in24 >= m.maxPerDay) {
      const ok = await confirmAsk({ title: s.prnTooManyTitle.replace("{n}", String(m.maxPerDay)), message: s.prnTooManyBody.replace("{count}", String(in24)).replace("{name}", m.name).replace("{n}", String(m.maxPerDay)), ok: s.prnLogAnyway, cancel: s.cancel });
      if (!ok) return;
    }
    run(() => send({ fn: "reminders.takeNow", args: { medicationId: m.medicationId } }), `${s.saved}: ${m.name}`);
  };

  return (
    <Enter style={styles.card}>
      <View style={styles.head}>
        <View style={styles.icon}>
          <Icon name="doses" size={18} color={tint.medications.fg} />
        </View>
        <Text style={styles.title} accessibilityRole="header">
          {s.todayDoses}
        </Text>
        {today.doses.length > 0 && <Text style={styles.count}>{s.homeDosesOf.replace("{a}", String(taken)).replace("{b}", String(today.doses.length))}</Text>}
      </View>
      {today.doses.map((d) => {
        const late = d.status === null && now - d.dueAt > LATE_MS;
        const wasLate = d.status === "taken" && d.takenAt !== null && d.takenAt - d.dueAt > LATE_MS;
        const answer =
          d.status === "taken"
            ? (wasLate ? s.takenLateAt : s.takenAt).replace("{time}", formatTime(d.takenAt ?? d.dueAt, s))
            : d.status === "skipped"
              ? [s.skippedLabel, d.reason && skipLabel(d.reason, s)].filter(Boolean).join(" · ")
              : null;
        return (
          <View key={`${d.medicationId}-${d.dueAt}`} style={styles.row}>
            <View style={styles.flex}>
              <Text style={[styles.name, d.status && styles.done]}>
                {formatTime(d.dueAt, s)} · {d.name}
                {d.dose ? ` ${d.dose}` : ""}
              </Text>
              {answer ? (
                <Text style={styles.answer}>{answer}</Text>
              ) : late ? (
                <Text style={styles.late}>{s.doseOverdue}</Text>
              ) : null}
              {d.status === "skipped" && !d.reason && (
                <Reasons label={s.whySkipped} options={SKIP_REASONS.map((r) => ({ key: r, text: skipLabel(r, s) }))} onPick={(r) => why(d.medicationId, d.dueAt, r)} s={s} />
              )}
            </View>
            <View style={styles.buttons}>
              <Tap
                style={[styles.button, d.status === "taken" && styles.buttonOn]}
                onPress={() => run(() => send({ fn: "reminders.mark", args: { medicationId: d.medicationId, dueAt: d.dueAt, status: "taken" } }))}
                accessibilityRole="button"
                accessibilityState={{ selected: d.status === "taken" }}
                accessibilityLabel={`${late ? s.takenLate : s.taken}: ${d.name}`}
              >
                <Ionicons name="checkmark" size={15} color={d.status === "taken" ? colors.onPrimary : colors.primary} />
                <Text style={[styles.buttonText, d.status === "taken" && styles.buttonTextOn]}>{late ? s.takenLate : s.taken}</Text>
              </Tap>
              <Tap
                style={[styles.button, d.status === "skipped" && styles.buttonOn]}
                onPress={() => run(() => send({ fn: "reminders.mark", args: { medicationId: d.medicationId, dueAt: d.dueAt, status: "skipped" } }))}
                accessibilityRole="button"
                accessibilityState={{ selected: d.status === "skipped" }}
                accessibilityLabel={`${s.skip}: ${d.name}`}
              >
                <Ionicons name="close" size={15} color={d.status === "skipped" ? colors.onPrimary : colors.primary} />
                <Text style={[styles.buttonText, d.status === "skipped" && styles.buttonTextOn]}>{s.skip}</Text>
              </Tap>
              {d.status === null && d.dueAt <= now && (
                <Tap style={styles.iconButton} onPress={() => run(() => snooze({ medicationId: d.medicationId, dueAt: d.dueAt }), s.snoozed)} accessibilityRole="button" accessibilityLabel={`${s.snooze}: ${d.name}`}>
                  <Ionicons name="alarm-outline" size={18} color={colors.primary} />
                </Tap>
              )}
            </View>
          </View>
        );
      })}
      {today.asNeeded.map((m) => {
        const times = m.taken.filter((at) => !isHidden(`${m.medicationId}-${at}`));
        const reasonOf = (at: number) => m.reasons[m.taken.indexOf(at)] ?? null;
        const last = m.recent.length ? Math.max(...m.recent) : null;
        const in24 = m.recent.filter((at) => at > now - 24 * HOUR_MS).length;
        const okAfter = m.minHours && last !== null && now - last < m.minHours * HOUR_MS ? last + m.minHours * HOUR_MS : null;
        // The newest dose, if it was just logged and doesn't say what it was for yet.
        const asking = times.length && now - Math.max(...times) < ASK_MS && !reasonOf(Math.max(...times)) ? Math.max(...times) : null;
        const choices = [...new Set([...m.pastReasons, ...s.logCommon])].slice(0, 6);
        return (
          <View key={m.medicationId} style={styles.row}>
            <View style={styles.flex}>
              <Text style={styles.name}>
                {m.name}
                {m.dose ? ` ${m.dose}` : ""}
              </Text>
              <Text style={styles.answer}>
                {[s.medAsNeededRule, last !== null && s.prnLast.replace("{when}", when(last)), m.maxPerDay && s.prnCount24.replace("{n}", String(in24)).replace("{max}", String(m.maxPerDay))].filter(Boolean).join(" · ")}
              </Text>
              {okAfter !== null && <Text style={styles.late}>{s.prnOkAfter.replace("{time}", formatTime(okAfter, s))}</Text>}
              {times.length > 0 && (
                <View style={styles.chips}>
                  {times.map((at) => (
                    <Tap
                      key={at}
                      style={styles.timeChip}
                      onPress={() => removeWithUndo({ key: `${m.medicationId}-${at}`, text: `${s.removed}: ${m.name} ${formatTime(at, s)}`, run: () => unmark({ medicationId: m.medicationId as Id<"medications">, dueAt: at }), onError: (e) => setError(errorText(e)) })}
                      accessibilityRole="button"
                      accessibilityLabel={`${s.remove}: ${m.name} ${formatTime(at, s)}`}
                    >
                      <Text style={styles.timeChipText}>{[formatTime(at, s), reasonOf(at)].filter(Boolean).join(" · ")}</Text>
                      <Ionicons name="close" size={14} color={colors.muted} />
                    </Tap>
                  ))}
                </View>
              )}
              {asking !== null && <Reasons label={s.whatFor} options={choices.map((c) => ({ key: c, text: c }))} onPick={(r) => why(m.medicationId as Id<"medications">, asking, r)} s={s} />}
            </View>
            <Tap style={styles.button} onPress={() => void takeOne(m)} accessibilityRole="button" accessibilityLabel={`${s.tookOne}: ${m.name}`}>
              <Ionicons name="add" size={15} color={colors.primary} />
              <Text style={styles.buttonText}>{s.tookOne}</Text>
            </Tap>
          </View>
        );
      })}
      {error && <Text style={styles.error}>{error}</Text>}
    </Enter>
  );
}

const dayStart = (at: number) => {
  const d = new Date(at);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

// One-tap reasons, plus "Something else" to type one.
function Reasons({ label, options, onPick, s }: { label: string; options: { key: string; text: string }[]; onPick: (reason: string) => void; s: Strings }) {
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  return (
    <Enter style={styles.reasons}>
      <Text style={styles.reasonLabel}>{label}</Text>
      <View style={styles.chips}>
        {options.map((o) => (
          <Tap key={o.key} style={styles.reasonChip} onPress={() => onPick(o.key)} accessibilityRole="button" accessibilityLabel={`${label} ${o.text}`}>
            <Text style={styles.reasonText}>{o.text}</Text>
          </Tap>
        ))}
        {!typing && (
          <Tap style={styles.reasonChip} onPress={() => setTyping(true)} accessibilityRole="button">
            <Text style={styles.reasonText}>{s.reasonOther}</Text>
          </Tap>
        )}
      </View>
      {typing && (
        <TextInput
          style={styles.reasonInput}
          value={text}
          onChangeText={setText}
          placeholder={s.reasonOther}
          placeholderTextColor={colors.muted}
          maxLength={60}
          autoFocus
          returnKeyType="done"
          onSubmitEditing={() => text.trim() && onPick(text.trim())}
          accessibilityLabel={label}
        />
      )}
    </Enter>
  );
}

const styles = themed(() => ({
  card: { ...ui.card, padding: 14, gap: 10 },
  empty: { ...ui.empty },
  head: { flexDirection: "row", alignItems: "center", gap: 8 },
  icon: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: tint.medications.bg },
  title: { flex: 1, fontSize: 16, fontWeight: "700", color: colors.text },
  count: { fontSize: 13, fontWeight: "600", color: colors.muted },
  row: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap", borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 },
  flex: { flex: 1, minWidth: 160, gap: 2 },
  name: { fontSize: 15, fontWeight: "600", color: colors.text },
  done: { color: colors.muted },
  answer: { fontSize: 13, color: colors.muted },
  late: { fontSize: 13, fontWeight: "600", color: colors.warningText },
  buttons: { flexDirection: "row", gap: 6, alignItems: "center" },
  button: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: TOUCH, paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.surface },
  buttonOn: { backgroundColor: colors.primary },
  buttonText: { fontSize: 14, fontWeight: "600", color: colors.primary },
  buttonTextOn: { color: colors.onPrimary },
  iconButton: { width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center", borderRadius: TOUCH / 2 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 },
  timeChip: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 32, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: colors.primarySoft },
  timeChipText: { fontSize: 13, color: colors.text },
  error: { color: colors.danger, fontSize: 13 },
  reasons: { gap: 6, marginTop: 6 },
  reasonLabel: { fontSize: 13, fontWeight: "600", color: colors.text },
  reasonChip: { ...ui.chip },
  reasonText: { fontSize: 13, color: colors.text },
  reasonInput: { color: colors.text, borderWidth: 1, borderColor: colors.inputBorder, backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: 10, paddingVertical: 8, fontSize: 14 },
}));
