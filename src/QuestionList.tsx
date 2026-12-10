// An appointment's questions to ask, in the user's order (convex/questions.ts): each numbered, the first three marked
// "Top 3" (the ones the dashboard shows), with Move up and Remove, the user's own marked with a person; and
// AddQuestion, "Add my question". Used in Visits and in Visit Prep.
import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useMutation } from "convex/react";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { Tap } from "./Tap";
import { colors, radius, themed, TOUCH } from "./theme";
import type { Strings } from "./i18n";

export const TOP_QUESTIONS = 3;

export function QuestionList({ id, questions, mine = [], s, run }: { id: Id<"visits">; questions: string[]; mine?: string[]; s: Strings; run: (fn: () => Promise<unknown>) => void }) {
  const move = useMutation(api.questions.move);
  const remove = useMutation(api.questions.remove);
  return (
    <View style={styles.list}>
      {questions.map((q, i) => {
        const top = i < TOP_QUESTIONS;
        return (
          <View key={`${i}-${q}`} style={styles.row}>
            <View style={[styles.rank, top && styles.rankTop]} accessibilityLabel={top ? `${s.questionsTop}, ${i + 1}` : String(i + 1)}>
              <Text style={[styles.rankText, top && styles.rankTextTop]}>{i + 1}</Text>
            </View>
            <Text style={styles.text}>{q}</Text>
            {mine.includes(q) && <Ionicons name="person-outline" size={14} color={colors.muted} accessibilityLabel={s.questionMine} />}
            {i > 0 && (
              <Tap style={styles.button} onPress={() => run(() => move({ id, index: i }))} accessibilityRole="button" accessibilityLabel={`${s.questionUp}: ${q}`}>
                <Ionicons name="arrow-up" size={16} color={colors.primary} />
              </Tap>
            )}
            <Tap style={styles.button} onPress={() => run(() => remove({ id, index: i }))} accessibilityRole="button" accessibilityLabel={`${s.remove}: ${q}`}>
              <Ionicons name="close" size={16} color={colors.muted} />
            </Tap>
          </View>
        );
      })}
      {questions.length > TOP_QUESTIONS && <Text style={styles.note}>{s.questionsTopNote}</Text>}
    </View>
  );
}

// A question in the user's own words, added at the end of the list.
export function AddQuestion({ id, s, run }: { id: Id<"visits">; s: Strings; run: (fn: () => Promise<unknown>) => Promise<unknown> | void }) {
  const add = useMutation(api.questions.add);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const submit = () => {
    if (!text.trim()) return;
    void Promise.resolve(run(() => add({ id, text }).then(() => setText(""))));
  };
  if (!open)
    return (
      <Tap style={styles.addOpen} onPress={() => setOpen(true)} accessibilityRole="button">
        <Ionicons name="add-circle-outline" size={16} color={colors.primary} />
        <Text style={styles.link}>{s.questionAdd}</Text>
      </Tap>
    );
  return (
    <View style={styles.addRow}>
      <TextInput
        style={styles.input}
        value={text}
        onChangeText={setText}
        onSubmitEditing={submit}
        placeholder={s.questionAddPlaceholder}
        placeholderTextColor={colors.muted}
        accessibilityLabel={s.questionAdd}
        autoFocus
        returnKeyType="done"
        maxLength={300}
      />
      <Tap style={[styles.addButton, !text.trim() && styles.off]} disabled={!text.trim()} onPress={submit} accessibilityRole="button" accessibilityLabel={s.questionAdd}>
        <Ionicons name="checkmark" size={18} color={colors.onPrimary} />
      </Tap>
      <Tap style={styles.button} onPress={() => (setOpen(false), setText(""))} accessibilityRole="button" accessibilityLabel={s.cancel}>
        <Ionicons name="close" size={18} color={colors.muted} />
      </Tap>
    </View>
  );
}

const styles = themed(() => ({
  list: { gap: 2 },
  row: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: TOUCH - 4 },
  rank: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.border },
  rankTop: { backgroundColor: colors.primary, borderColor: colors.primary },
  rankText: { fontSize: 12, fontWeight: "700", color: colors.muted },
  rankTextTop: { color: colors.onPrimary },
  text: { flex: 1, fontSize: 15, lineHeight: 21, color: colors.text },
  button: { width: 36, height: 36, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  note: { fontSize: 13, color: colors.muted, marginTop: 2 },
  addOpen: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: TOUCH, alignSelf: "flex-start" },
  link: { color: colors.primary, fontWeight: "600", fontSize: 14 },
  addRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  input: { flex: 1, color: colors.text, borderWidth: 1, borderColor: colors.inputBorder, backgroundColor: colors.surface, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8, fontSize: 15, minWidth: 0 },
  addButton: { width: TOUCH, height: TOUCH, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary },
  off: { opacity: 0.4 },
}));
