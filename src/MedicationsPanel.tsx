// Medications (convex/medications.ts, convex/reminders.ts): today's doses to answer first (./TodayDoses.tsx), then a
// box per medication with its dose, schedule, next dose, status and supply (two to a row on phones, three on wider
// screens, so none is missed going down the list); the open one spans the row with that medication's details: generic
// name, form, prescriber, how to take it, per-time doses, its schedule, a month of doses (./DoseCalendar.tsx),
// refills, the eScript photo, side effects and history. Then the interaction check and the printable medication list
// (./medList.ts). A pill bottle scan fills the add form. Reminder messages with Taken / Skip / Snooze appear in the chat.
import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Platform, ScrollView, Text, TextInput, useWindowDimensions, View } from "react-native";
import { Tap } from "./Tap";
import { useMutation, useQuery } from "convex/react";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { colors, radius, themed, tint, TOUCH, ui } from "./theme";
import type { Strings } from "./i18n";
import { pickPhoto, uploadPhoto } from "./photo";
import { Enter, Reveal, SwapIcon } from "./Motion";
import { DoseInput } from "./DoseInput";
import { useLabelScan, timesFor } from "./labelScan";
import { medListHtml, printHtml } from "./medList";
import { Icon } from "./Icon";
import { TodayDoses } from "./TodayDoses";
import { DoseCalendar } from "./DoseCalendar";
import { confirmAsk, errorText, removeWithUndo, useHidden } from "./feedback";
import { formatClock, formatDate, formatTime } from "./format";
import { splitTimes } from "./times";
import { describeRule as describe } from "./medSchedule";
import { draftFrom, newDraft, ScheduleEditor, scheduleFrom, type Draft } from "./ScheduleEditor";

const FORMS = ["tablet", "capsule", "liquid", "inhaler", "patch", "injection", "cream", "drops", "other"] as const;
type Form = (typeof FORMS)[number];

const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

function when(at: number, s: Strings) {
  const d = new Date(at);
  const time = formatTime(at, s);
  return d.toDateString() === new Date().toDateString() ? `${s.today} ${time}` : `${formatDate(at, s, { weekday: "short" })} ${time}`;
}


// Possible interactions between the user's medications, from the FDA labels (convex/drugs.ts). Looked up when the
// tab opens; each pair opens to the label's own sentence.
function SafetyCard({ s }: { s: Strings }) {
  const view = useQuery(api.drugs.view);
  const ensure = useMutation(api.drugs.ensure);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    void ensure().catch(() => {});
  }, [ensure]);
  if (!view || view.total === 0) return null;
  const items = [
    ...view.interactions.map((i) => ({
      key: `${i.a}|${i.b}`,
      title: s.safetyPair.replace("{a}", i.a).replace("{b}", i.b),
      body: i.excerpt,
      hint: s.safetyMentions.replace("{a}", i.a).replace("{term}", i.term),
    })),
    ...view.boxed.map((b) => ({ key: `boxed|${b.name}`, title: s.safetyBoxed.replace("{name}", b.name), body: b.text, hint: "" })),
  ];
  const warn = items.length > 0;
  return (
    <Enter>
      <View style={[styles.safety, warn && styles.safetyWarn]}>
        <View style={styles.safetyHead}>
          <SwapIcon id={view.pending ? "pending" : warn ? "warn" : "ok"}>
            <Ionicons
              name={view.pending ? "hourglass-outline" : warn ? "warning-outline" : "shield-checkmark-outline"}
              size={20}
              color={warn ? colors.warningText : colors.primary}
            />
          </SwapIcon>
          <Text style={styles.safetyTitle} accessibilityRole="header">
            {s.safetyTitle}
          </Text>
        </View>
        {view.pending && !warn && <Text style={styles.small}>{s.safetyChecking}</Text>}
        {!view.pending && !warn && view.checked > 1 && <Text style={styles.line}>{s.safetyNone.replace("{n}", String(view.checked))}</Text>}
        {items.map((it) => (
          <View key={it.key} style={styles.safetyItem}>
            <Tap style={styles.medHead} onPress={() => setOpen(open === it.key ? null : it.key)} accessibilityRole="button" accessibilityState={{ expanded: open === it.key }}>
              <Text style={[styles.line, styles.flex, styles.bold]}>{it.title}</Text>
              <SwapIcon id={open === it.key ? "up" : "down"}>
                <Ionicons name={open === it.key ? "chevron-up" : "chevron-down"} size={18} color={colors.muted} />
              </SwapIcon>
            </Tap>
            <Reveal open={open === it.key}>
              <View style={styles.form}>
                {it.hint ? <Text style={styles.small}>{it.hint}</Text> : null}
                <Text style={styles.quote}>{it.body}</Text>
              </View>
            </Reveal>
          </View>
        ))}
        {view.unknown.length > 0 && <Text style={styles.small}>{s.safetyUnknown.replace("{names}", view.unknown.join(", "))}</Text>}
        {warn && <Text style={styles.small}>{s.safetyAsk}</Text>}
        <Text style={styles.source}>{s.safetySource}</Text>
      </View>
    </Enter>
  );
}

function FormChips({ value, onChange, s }: { value: Form | null; onChange: (f: Form | null) => void; s: Strings }) {
  return (
    <View style={styles.chips}>
      {FORMS.map((f) => (
        <Tap key={f} style={[styles.chip, value === f && styles.chipOn]} onPress={() => onChange(value === f ? null : f)} accessibilityRole="radio" accessibilityState={{ selected: value === f }}>
          <Text style={[styles.chipText, value === f && styles.chipTextOn]}>{s[`form_${f}`]}</Text>
        </Tap>
      ))}
    </View>
  );
}

function Detail({ id, s }: { id: Id<"medications">; s: Strings }) {
  const med = useQuery(api.medications.detail, { id });
  const update = useMutation(api.medications.update);
  const pause = useMutation(api.medications.pause);
  const resume = useMutation(api.medications.resume);
  const stop = useMutation(api.reminders.remove);
  const addEffect = useMutation(api.medications.addSideEffect);
  const removeEffect = useMutation(api.medications.removeSideEffect);
  const setSupply = useMutation(api.medications.setSupply);
  const refill = useMutation(api.medications.refill);
  const setScript = useMutation(api.medications.setScript);
  const uploadUrl = useMutation(api.chat.generateUploadUrl);
  const claim = useMutation(api.chat.claimUpload);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<{ genericName: string; prescriber: string; notes: string; directions: string; dose: string; form: Form | null; timeDoses: Record<string, string> } | null>(null);
  const [effect, setEffect] = useState("");
  const [supplyDraft, setSupplyDraft] = useState<{ left: string; perDose: string; warnDays: string } | null>(null);
  const [refillAmount, setRefillAmount] = useState("");
  const [schedDraft, setSchedDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const isHidden = useHidden();
  const [error, setError] = useState<string | null>(null);

  if (med === undefined) return <ActivityIndicator color={colors.primary} />;
  if (med === null) return null;

  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const startEdit = () => {
    setDraft({
      genericName: med.genericName ?? "",
      prescriber: med.prescriber ?? "",
      notes: med.notes ?? "",
      directions: med.directions ?? "",
      dose: med.dose ?? "",
      form: med.form,
      timeDoses: Object.fromEntries(med.timeDoses.map((t) => [t.time, t.dose])),
    });
    setEditing(true);
  };

  const saveEdit = () =>
    run(async () => {
      if (!draft) return;
      await update({
        id,
        genericName: draft.genericName,
        prescriber: draft.prescriber,
        notes: draft.notes,
        directions: draft.directions,
        dose: draft.dose,
        ...(draft.form && { form: draft.form }),
        ...(med.rule.kind === "daily" && {
          timeDoses: Object.entries(draft.timeDoses).filter(([, d]) => d.trim()).map(([time, dose]) => ({ time, dose })),
        }),
      });
      setEditing(false);
    });

  const addScript = () =>
    run(async () => {
      const photo = await pickPhoto(Platform.OS === "web" ? "library" : "camera");
      if (!photo) return;
      const storageId = await uploadPhoto(photo, () => uploadUrl(), (sid) => claim({ storageId: sid as Id<"_storage"> }));
      await setScript({ id, storageId: storageId as Id<"_storage"> });
    });

  const eventLabel = (k: string) => s[`medEvent_${k}` as "medEvent_started"] ?? k;

  return (
    <View style={styles.detail}>
      {editing && draft ? (
        <View style={styles.form}>
          <DoseInput value={draft.dose} onChange={(dose) => setDraft({ ...draft, dose })} s={s} />
          <TextInput style={styles.input} placeholder={s.medDirectionsPlaceholder} placeholderTextColor={colors.muted} value={draft.directions} onChangeText={(directions) => setDraft({ ...draft, directions })} maxLength={200} />
          {med.rule.kind === "daily" && med.rule.times.length > 1 && (
            <>
              <Text style={styles.small}>{s.medDosePerTime}</Text>
              {med.rule.times.map((time) => (
                <View key={time} style={styles.inline}>
                  <Text style={styles.label}>{formatClock(time, s)}</Text>
                  <TextInput
                    style={[styles.input, styles.flex]}
                    placeholder={draft.dose || s.dosePlaceholder}
                    placeholderTextColor={colors.muted}
                    value={draft.timeDoses[time] ?? ""}
                    onChangeText={(d) => setDraft({ ...draft, timeDoses: { ...draft.timeDoses, [time]: d } })}
                  />
                </View>
              ))}
            </>
          )}
          <TextInput style={styles.input} placeholder={s.medGenericPlaceholder} placeholderTextColor={colors.muted} value={draft.genericName} onChangeText={(genericName) => setDraft({ ...draft, genericName })} />
          <FormChips value={draft.form} onChange={(form) => setDraft({ ...draft, form })} s={s} />
          <TextInput style={styles.input} placeholder={s.medPrescriberPlaceholder} placeholderTextColor={colors.muted} value={draft.prescriber} onChangeText={(prescriber) => setDraft({ ...draft, prescriber })} />
          <TextInput style={styles.input} placeholder={s.medNotesPlaceholder} placeholderTextColor={colors.muted} value={draft.notes} onChangeText={(notes) => setDraft({ ...draft, notes })} multiline />
          <View style={styles.inline}>
            <Tap style={styles.button} onPress={() => void saveEdit()} disabled={busy} accessibilityRole="button">
              <Text style={styles.buttonText}>{s.save}</Text>
            </Tap>
            <Tap onPress={() => setEditing(false)} accessibilityRole="button">
              <Text style={styles.link}>{s.cancel}</Text>
            </Tap>
          </View>
        </View>
      ) : (
        <>
          {(med.genericName || med.form || med.prescriber) && (
            <Text style={styles.line}>
              {[med.genericName, med.form && s[`form_${med.form}`], med.prescriber && s.medPrescribedBy.replace("{who}", med.prescriber)].filter(Boolean).join(" · ")}
            </Text>
          )}
          {med.timeDoses.length > 0 && <Text style={styles.small}>{med.timeDoses.map((t) => `${formatClock(t.time, s)}: ${t.dose}`).join(" · ")}</Text>}
          {med.directions && <Text style={styles.line}>{med.directions}</Text>}
          {med.notes && <Text style={styles.small}>{med.notes}</Text>}
          <Tap onPress={startEdit} accessibilityRole="button">
            <Text style={styles.link}>{s.medEditDetails}</Text>
          </Tap>
        </>
      )}

      {med.status !== "stopped" && (
        <>
          <Text style={styles.section}>{s.medSchedule}</Text>
          {schedDraft ? (
            <View style={styles.form}>
              <ScheduleEditor value={schedDraft} onChange={setSchedDraft} s={s} />
              <View style={styles.inline}>
                <Tap
                  style={styles.button}
                  onPress={() =>
                    void run(async () => {
                      await update({ id, schedule: scheduleFrom(schedDraft) });
                      setSchedDraft(null);
                    })
                  }
                  disabled={busy}
                  accessibilityRole="button"
                >
                  <Text style={styles.buttonText}>{s.save}</Text>
                </Tap>
                <Tap onPress={() => setSchedDraft(null)} accessibilityRole="button">
                  <Text style={styles.link}>{s.cancel}</Text>
                </Tap>
              </View>
            </View>
          ) : (
            <View style={styles.inline}>
              <Text style={[styles.line, styles.flex]}>{describe(med.rule, s)}</Text>
              <Tap onPress={() => setSchedDraft(draftFrom(med.rule, med.nextAt))} accessibilityRole="button">
                <Text style={styles.link}>{s.medChangeSchedule}</Text>
              </Tap>
            </View>
          )}
        </>
      )}

      <Text style={styles.section}>{s.medSupply}</Text>
      {med.supply && !supplyDraft ? (
        <View style={styles.inline}>
          <Text style={[styles.line, med.daysLeft !== null && med.daysLeft <= med.supply.warnDays && styles.warn]}>
            {med.daysLeft === null ? s.medSupplyLeft.replace("{left}", String(med.supply.left)) : s.medSupplyLine.replace("{left}", String(med.supply.left)).replace("{days}", String(med.daysLeft))}
          </Text>
          <TextInput style={[styles.input, styles.short]} placeholder="+30" placeholderTextColor={colors.muted} value={refillAmount} onChangeText={setRefillAmount} keyboardType="numeric" />
          <Tap onPress={() => void run(async () => (await refill({ id, amount: Number(refillAmount) || undefined }), setRefillAmount("")))} accessibilityRole="button">
            <Text style={styles.link}>{s.medRefilled}</Text>
          </Tap>
          <Tap onPress={() => setSupplyDraft({ left: String(med.supply!.left), perDose: String(med.supply!.perDose), warnDays: String(med.supply!.warnDays) })} accessibilityRole="button">
            <Text style={styles.link}>{s.edit}</Text>
          </Tap>
        </View>
      ) : supplyDraft ? (
        // One labeled row per number, so the labels never wrap between the boxes.
        <View style={styles.form}>
          {(
            [
              ["left", s.medLeft],
              ["perDose", s.medPerDose],
              ["warnDays", s.medWarnDays],
            ] as const
          ).map(([key, text]) => (
            <View key={key} style={styles.field}>
              <Text style={[styles.label, styles.flex]}>{text}</Text>
              <TextInput style={[styles.input, styles.short]} value={supplyDraft[key]} onChangeText={(v) => setSupplyDraft({ ...supplyDraft, [key]: v })} keyboardType="numeric" accessibilityLabel={text} />
            </View>
          ))}
          <View style={styles.inline}>
          <Tap
            style={styles.button}
            onPress={() =>
              void run(async () => {
                await setSupply({ id, left: Number(supplyDraft.left), perDose: Number(supplyDraft.perDose), warnDays: Number(supplyDraft.warnDays) || 7 });
                setSupplyDraft(null);
              })
            }
            accessibilityRole="button"
          >
            <Text style={styles.buttonText}>{s.save}</Text>
          </Tap>
          <Tap onPress={() => setSupplyDraft(null)} accessibilityRole="button">
            <Text style={styles.link}>{s.cancel}</Text>
          </Tap>
          </View>
        </View>
      ) : (
        <Tap onPress={() => setSupplyDraft({ left: "", perDose: "1", warnDays: "7" })} accessibilityRole="button">
          <Text style={styles.link}>{s.medTrackSupply}</Text>
        </Tap>
      )}

      <Text style={styles.section}>{s.medScript}</Text>
      {med.scriptUrl ? (
        <View style={styles.inline}>
          <Image source={{ uri: med.scriptUrl }} style={styles.script} accessibilityLabel={s.medScript} />
          <View style={styles.form}>
            <Tap onPress={() => void addScript()} accessibilityRole="button">
              <Text style={styles.link}>{s.medReplaceScript}</Text>
            </Tap>
            <Tap onPress={() => void run(() => setScript({ id, storageId: null }))} accessibilityRole="button">
              <Text style={[styles.link, styles.danger]}>{s.remove}</Text>
            </Tap>
          </View>
        </View>
      ) : (
        <Tap onPress={() => void addScript()} accessibilityRole="button">
          <Text style={styles.link}>{s.medAddScript}</Text>
        </Tap>
      )}

      <Text style={styles.section}>{s.medSideEffects}</Text>
      {med.sideEffects.filter((e) => !isHidden(e._id)).map((e) => (
        <View key={e._id} style={styles.inline}>
          <Text style={[styles.line, styles.flex]}>
            {formatDate(e.date, s)} · {e.effect}
            {e.severity !== null ? ` ${e.severity}/10` : ""}
          </Text>
          <Tap onPress={() => removeWithUndo({ key: e._id, text: `${s.removed}: ${e.effect}`, run: () => removeEffect({ id: e._id }), onError: (err) => setError(errorText(err)) })} accessibilityRole="button" accessibilityLabel={s.remove}>
            <Ionicons name="close" size={18} color={colors.muted} />
          </Tap>
        </View>
      ))}
      <View style={styles.inline}>
        <TextInput style={[styles.input, styles.flex]} placeholder={s.medSideEffectPlaceholder} placeholderTextColor={colors.muted} value={effect} onChangeText={setEffect} maxLength={200} />
        <Tap onPress={() => void run(async () => (await addEffect({ id, effect }), setEffect("")))} disabled={!effect.trim()} accessibilityRole="button" accessibilityLabel={s.medAddSideEffect}>
          <Ionicons name="add-circle" size={26} color={effect.trim() ? colors.primary : colors.border} />
        </Tap>
      </View>

      <Text style={styles.section}>{s.medCalendar}</Text>
      <DoseCalendar id={id} asNeeded={med.rule.kind === "asNeeded"} s={s} />

      {med.events.length > 0 && <Text style={styles.section}>{s.medHistory}</Text>}
      {med.events.map((e) => (
        <Text key={e._id} style={styles.small}>
          {formatDate(e.at, s, { year: "numeric", month: "short", day: "numeric" })} · {eventLabel(e.kind)}
          {e.note ? ` (${e.note})` : ""}
        </Text>
      ))}

      {med.status !== "stopped" && (
        <View style={styles.inline}>
          {med.status === "active" ? (
            <Tap onPress={() => void run(() => pause({ id }))} accessibilityRole="button">
              <Text style={styles.link}>{s.medPause}</Text>
            </Tap>
          ) : (
            <Tap onPress={() => void run(() => resume({ id }))} accessibilityRole="button">
              <Text style={styles.link}>{s.medResume}</Text>
            </Tap>
          )}
          <Tap
            onPress={async () => {
              if (await confirmAsk({ title: s.medStopTitle.replace("{name}", med.name), message: s.medStopBody, ok: s.medStop, cancel: s.cancel })) await run(() => stop({ id }));
            }}
            accessibilityRole="button"
          >
            <Text style={[styles.link, styles.danger]}>{s.medStop}</Text>
          </Tap>
        </View>
      )}
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

export function MedicationsPanel({ s }: { s: Strings }) {
  const meds = useQuery(api.medications.all);
  const add = useMutation(api.reminders.add);
  const [open, setOpen] = useState<Id<"medications"> | null>(null);
  const [showStopped, setShowStopped] = useState(false);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [dose, setDose] = useState("");
  const [form, setForm] = useState<Form | null>(null);
  const [genericName, setGenericName] = useState("");
  const [prescriber, setPrescriber] = useState("");
  const [directions, setDirections] = useState("");
  const [sched, setSched] = useState<Draft>(newDraft);
  const [timeDoses, setTimeDoses] = useState<Record<string, string>>({});
  const [days, setDays] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fromLabel, setFromLabel] = useState<string | null>(null);
  const [printing, setPrinting] = useState(false);
  const me = useQuery(api.chat.me);
  const threeUp = useWindowDimensions().width >= 600;

  const list = (meds ?? []).filter((m) => showStopped || m.status !== "stopped");
  const stoppedCount = (meds ?? []).filter((m) => m.status === "stopped").length;
  const current = (meds ?? []).filter((m) => m.status !== "stopped");
  const parsedTimes = sched.mode === "daily" ? splitTimes(sched.times) : [];

  // Fills the add form from a pill bottle photo; the user checks it before saving.
  const label = useLabelScan(s, (l) => {
    setName(l.name);
    setDose(l.dose ?? "");
    setGenericName(l.genericName ?? "");
    setPrescriber(l.prescriber ?? "");
    setForm(l.form ?? null);
    setDirections(l.instructions ?? "");
    if (l.everyHours) setSched({ ...newDraft(), mode: "interval", hours: String(l.everyHours) });
    else if (l.timesPerDay) setSched({ ...newDraft(), times: timesFor(l.timesPerDay) });
    setFromLabel(l.instructions ?? "");
    setAdding(true);
  });

  // Medicine, strength / dose, when and how, notes: the current (active and paused) medications.
  const printList = async () => {
    setError(null);
    setPrinting(true);
    try {
      const rows = current.map((m) => ({
        name: [m.name, m.status === "paused" ? `(${s.medListPaused})` : ""].filter(Boolean).join(" "),
        dose: m.dose ?? "",
        when: [m.timeDoses.length ? m.timeDoses.map((t) => `${t.time}: ${t.dose}`).join(", ") : describe(m.rule, s), m.directions].filter(Boolean).join("\n"),
        notes: m.notes ?? "",
      }));
      await printHtml(medListHtml(rows, s, me?.name ?? undefined), s, s.medList);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setPrinting(false);
    }
  };

  const save = async () => {
    setError(null);
    try {
      await add({
        name,
        dose: dose || undefined,
        days: days ? Number(days) : undefined,
        genericName: genericName || undefined,
        prescriber: prescriber || undefined,
        directions: directions || undefined,
        ...(form && { form }),
        ...(sched.mode === "daily" && {
          timeDoses: parsedTimes.filter((t) => timeDoses[t]?.trim()).map((t) => ({ time: t.padStart(5, "0"), dose: timeDoses[t] })),
        }),
        schedule: scheduleFrom(sched),
      });
      setAdding(false);
      setName("");
      setDose("");
      setDays("");
      setGenericName("");
      setPrescriber("");
      setDirections("");
      setForm(null);
      setTimeDoses({});
      setSched(newDraft());
      setFromLabel(null);
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.panel}>
      <Text style={styles.note}>{s.medsIntro}</Text>
      {current.length > 0 && <TodayDoses s={s} />}
      {meds?.length === 0 && !adding && <Text style={styles.empty}>{s.remindersEmpty}</Text>}
      {list.length > 0 && (
        <View style={styles.tiles}>
          {list.map((m) => {
            const isOpen = open === m._id;
            const c = tint.medications;
            const lowSupply = m.daysLeft !== null && m.daysLeft <= (m.warnDays ?? 7) && m.status !== "stopped";
            return (
              <View key={m._id} style={[styles.tile, isOpen ? styles.tileOpen : threeUp ? styles.third : styles.half, m.status !== "active" && styles.medInactive]}>
                <Tap
                  style={styles.tileHead}
                  onPress={() => setOpen(isOpen ? null : m._id)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: isOpen }}
                  accessibilityLabel={[m.name, m.dose, m.status !== "active" ? (m.status === "paused" ? s.medPaused : s.medStopped) : null, describe(m.rule, s)].filter(Boolean).join(", ")}
                >
                  <View style={styles.tileTop}>
                    <View style={[styles.tileIcon, { backgroundColor: m.status === "active" ? c.bg : colors.border }]}>
                      <Icon name="medications" size={20} color={m.status === "active" ? c.fg : colors.muted} />
                    </View>
                    {m.status !== "active" && (
                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>{m.status === "paused" ? s.medPaused : s.medStopped}</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.tileName} numberOfLines={isOpen ? undefined : 2}>
                    {m.name}
                  </Text>
                  {!!m.dose && <Text style={styles.tileDose}>{m.dose}</Text>}
                  <View style={styles.tileLine}>
                    <Ionicons name="time-outline" size={14} color={colors.muted} />
                    <Text style={[styles.small, styles.flex]}>{describe(m.rule, s)}</Text>
                  </View>
                  {!!m.nextAt && (
                    <Text style={styles.tileNext}>{cap(s.nextAt.replace("{when}", when(m.nextAt, s)))}</Text>
                  )}
                  {m.daysLeft !== null && m.status !== "stopped" && (
                    <Text style={[styles.small, lowSupply && styles.lowSupply]}>
                      {lowSupply ? "⚠ " : ""}
                      {s.medDaysLeft.replace("{n}", String(m.daysLeft))}
                    </Text>
                  )}
                  <View style={styles.tileMore}>
                    <Text style={styles.link}>{isOpen ? s.close : s.medDetails}</Text>
                    <SwapIcon id={isOpen ? "up" : "down"}>
                      <Ionicons name={isOpen ? "chevron-up" : "chevron-down"} size={16} color={colors.primary} />
                    </SwapIcon>
                  </View>
                </Tap>
                {isOpen && (
                  <Enter from={8}>
                    <Detail id={m._id} s={s} />
                  </Enter>
                )}
              </View>
            );
          })}
        </View>
      )}
      {stoppedCount > 0 && (
        <Tap onPress={() => setShowStopped(!showStopped)} accessibilityRole="button">
          <Text style={styles.link}>{(showStopped ? s.medHideStopped : s.medShowStopped).replace("{n}", String(stoppedCount))}</Text>
        </Tap>
      )}

      {adding ? (
        <Enter style={styles.form}>
          {fromLabel !== null && (
            <View style={styles.scanNote}>
              <Ionicons name="scan-outline" size={18} color={colors.primary} />
              <View style={styles.flex}>
                <Text style={styles.line}>{s.medScanCheck}</Text>
                {fromLabel ? <Text style={styles.small}>{s.medFromLabel.replace("{text}", fromLabel)}</Text> : null}
              </View>
            </View>
          )}
          <TextInput style={styles.input} placeholder={s.medPlaceholder} placeholderTextColor={colors.muted} value={name} onChangeText={setName} />
          <DoseInput value={dose} onChange={setDose} s={s} />
          <TextInput style={styles.input} placeholder={s.medDirectionsPlaceholder} placeholderTextColor={colors.muted} value={directions} onChangeText={setDirections} maxLength={200} />
          <ScheduleEditor value={sched} onChange={setSched} s={s} />
          {parsedTimes.length > 1 && (
            <>
              <Text style={styles.small}>{s.medDosePerTime}</Text>
              {parsedTimes.map((t) => (
                <View key={t} style={styles.inline}>
                  <Text style={styles.label}>{t}</Text>
                  <TextInput style={[styles.input, styles.flex]} placeholder={dose || s.dosePlaceholder} placeholderTextColor={colors.muted} value={timeDoses[t] ?? ""} onChangeText={(d) => setTimeDoses({ ...timeDoses, [t]: d })} />
                </View>
              ))}
            </>
          )}
          <View style={styles.inline}>
            <Text style={styles.label}>{s.forLabel}</Text>
            <TextInput style={[styles.input, styles.short]} value={days} onChangeText={setDays} keyboardType="numeric" placeholder="∞" placeholderTextColor={colors.muted} />
            <Text style={styles.label}>{s.daysKeepGoing}</Text>
          </View>
          <Text style={styles.small}>{s.medOptional}</Text>
          <TextInput style={styles.input} placeholder={s.medGenericPlaceholder} placeholderTextColor={colors.muted} value={genericName} onChangeText={setGenericName} />
          <FormChips value={form} onChange={setForm} s={s} />
          <TextInput style={styles.input} placeholder={s.medPrescriberPlaceholder} placeholderTextColor={colors.muted} value={prescriber} onChangeText={setPrescriber} />
          <View style={styles.inline}>
            <Tap style={styles.button} onPress={() => void save()} accessibilityRole="button">
              <Text style={styles.buttonText}>{s.saveReminder}</Text>
            </Tap>
            <Tap onPress={() => (setAdding(false), setFromLabel(null))} accessibilityRole="button">
              <Text style={styles.link}>{s.cancel}</Text>
            </Tap>
          </View>
        </Enter>
      ) : (
        <View style={styles.addRows}>
          <Tap style={[styles.addRow, styles.flex]} onPress={() => setAdding(true)} accessibilityRole="button">
            <Ionicons name="add-circle-outline" size={20} color={colors.primary} />
            <Text style={styles.link}>{s.medAdd}</Text>
          </Tap>
          <Tap style={[styles.addRow, styles.flex]} onPress={() => void label.scan()} disabled={label.scanning} accessibilityRole="button" accessibilityState={{ busy: label.scanning }}>
            <SwapIcon id={label.scanning ? "busy" : "scan"}>
              {label.scanning ? <ActivityIndicator color={colors.primary} /> : <Icon name="scan" size={20} color={colors.primary} />}
            </SwapIcon>
            <Text style={styles.link}>{label.scanning ? s.medScanning : s.medScan}</Text>
          </Tap>
        </View>
      )}
      {(error || label.error) && <Text style={styles.error}>{error ?? label.error}</Text>}
      <SafetyCard s={s} />
      {current.length > 0 && (
        <Tap style={styles.listCard} onPress={() => void printList()} disabled={printing} accessibilityRole="button" accessibilityState={{ busy: printing }}>
          <View style={styles.listIcon}>
            <SwapIcon id={printing ? "busy" : "list"}>
              {printing ? <ActivityIndicator color={colors.primary} /> : <Icon name="medList" size={20} color={colors.primary} />}
            </SwapIcon>
          </View>
          <View style={styles.flex}>
            <Text style={styles.medName}>{s.medList}</Text>
            <Text style={styles.small}>{s.medListHint}</Text>
          </View>
          <Ionicons name="print-outline" size={20} color={colors.primary} />
        </Tap>
      )}
    </ScrollView>
  );
}

const styles = themed(() => ({
  scroll: { flex: 1, backgroundColor: colors.bg },
  panel: { padding: 16, gap: 10, maxWidth: 760, width: "100%", alignSelf: "center" },
  note: { color: colors.muted, fontSize: 14, lineHeight: 19 },
  empty: { ...ui.empty },
  small: { color: colors.muted, fontSize: 13 },
  line: { color: colors.text, fontSize: 14 },
  warn: { color: colors.danger, fontWeight: "600" },
  section: { fontSize: 17, fontWeight: "700", color: colors.text, marginTop: 6 },
  flex: { flex: 1 },
  // A box per medication; the open one takes the whole row for its details.
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  half: { flexBasis: "46%", flexGrow: 1, maxWidth: "50%" },
  third: { flexBasis: "30%", flexGrow: 1, maxWidth: "33.4%" },
  tileOpen: { flexBasis: "100%" },
  tile: { ...ui.card, padding: 14, gap: 8, borderTopWidth: 4, borderTopColor: tint.medications.fg },
  medInactive: { backgroundColor: colors.bg, borderTopColor: colors.inputBorder },
  medHead: { flexDirection: "row", alignItems: "center", gap: 10 },
  tileHead: { gap: 6 },
  tileTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 },
  tileIcon: { width: 38, height: 38, borderRadius: 29, alignItems: "center", justifyContent: "center" },
  badge: { borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: colors.warningSoft },
  badgeText: { fontSize: 12, fontWeight: "700", color: colors.warningText },
  tileName: { fontSize: 17, fontWeight: "700", color: colors.text },
  tileDose: { fontSize: 15, color: colors.text },
  tileLine: { flexDirection: "row", alignItems: "flex-start", gap: 4 },
  tileNext: { fontSize: 13, fontWeight: "600", color: colors.primary },
  lowSupply: { color: colors.warningText, fontWeight: "600" },
  tileMore: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  medName: { fontSize: 15, fontWeight: "600", color: colors.text },
  dose: { fontWeight: "400", color: colors.muted },
  status: { fontSize: 12, fontWeight: "600", color: colors.warningText },
  detail: { gap: 6, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8 },
  form: { gap: 8 },
  input: { color: colors.text, borderWidth: 1, borderColor: colors.inputBorder, backgroundColor: colors.surface, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8, fontSize: 15, minWidth: 0 },
  short: { width: 64, textAlign: "center" },
  inline: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  field: { flexDirection: "row", alignItems: "center", gap: 8, maxWidth: 360 },
  label: { color: colors.text, fontSize: 14 },
  chips: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  chip: { ...ui.chip },
  chipOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  chipText: { color: colors.text, fontSize: 13 },
  chipTextOn: { color: colors.primary, fontWeight: "600" },
  script: { width: 96, height: 96, borderRadius: 12, backgroundColor: colors.border },
  button: { backgroundColor: colors.primary, borderRadius: radius.pill, paddingVertical: 9, paddingHorizontal: 14, minHeight: TOUCH, justifyContent: "center" },
  buttonText: { color: colors.onPrimary, fontWeight: "600", fontSize: 14 },
  addRow: { ...ui.addButton, minWidth: 200 },
  addRows: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  scanNote: { flexDirection: "row", gap: 8, alignItems: "flex-start", backgroundColor: colors.primarySoft, borderRadius: 12, padding: 10 },
  listCard: { ...ui.card, flexDirection: "row", alignItems: "center", gap: 12, padding: 12, minHeight: TOUCH },
  listIcon: { width: 38, height: 38, borderRadius: 29, alignItems: "center", justifyContent: "center", backgroundColor: colors.primarySoft },
  safety: { ...ui.card, padding: 12, gap: 8 },
  safetyWarn: { backgroundColor: colors.warningSoft, borderColor: colors.amber },
  safetyHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  safetyTitle: { fontSize: 15, fontWeight: "700", color: colors.text },
  safetyItem: { gap: 6, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8 },
  bold: { fontWeight: "600" },
  quote: { color: colors.text, fontSize: 14, lineHeight: 20, borderLeftWidth: 3, borderLeftColor: colors.amber, paddingLeft: 10 },
  source: { color: colors.muted, fontSize: 12 },
  link: { color: colors.primary, fontWeight: "600", fontSize: 14 },
  danger: { color: colors.danger },
  error: { color: colors.danger, fontSize: 13 },
}));
