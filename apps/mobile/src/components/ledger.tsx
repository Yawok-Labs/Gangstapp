import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { entryTag, type FamilyEntry, isOutflow } from "@/lib/books";
import { agentById } from "@/lib/family";
import { CATEGORY, TAG, utc } from "@/lib/labels";
import { formatHbar, toTinybar } from "@/lib/money";
import { color, font, space, touch } from "@/theme/tokens";

import { Chip, Portrait } from "./ui";

/** One ledger movement. Tap opens the transaction sheet with its proofs. */
export function LedgerRow({
  entry,
  showAgent = true,
}: {
  entry: FamilyEntry;
  showAgent?: boolean;
}) {
  const tag = TAG[entryTag(entry)];
  const what = describe(entry);
  const out = isOutflow(entry);
  const agent = agentById(entry.agentId);
  const amount = `${out ? "−" : "+"}${formatHbar(toTinybar(entry.hbar), 4)} ℏ`;
  return (
    <Pressable
      onPress={() =>
        router.push({
          pathname: "/tx/[id]",
          params: { id: entry.transactionId, leg: entry.leg, agent: entry.agentId },
        })
      }
      accessibilityRole="button"
      accessibilityLabel={`${what}, ${tag.label}, ${amount}, ${utc(entry.consensusAt)}`}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: color.navy800 }]}
    >
      {showAgent && agent ? (
        <Portrait source={agent.portrait} backdrop={agent.backdrop} size={34} />
      ) : null}
      <View style={styles.middle}>
        <Text style={styles.what} numberOfLines={1}>
          {what}
        </Text>
        <View style={styles.meta}>
          <Chip tone={tag.tone}>{tag.label}</Chip>
          <Text style={styles.when}>{utc(entry.consensusAt)}</Text>
        </View>
      </View>
      <Text style={[styles.amount, { color: out ? color.down : color.up }]}>{amount}</Text>
    </Pressable>
  );
}

/** Category in words; the agent's own HCS ledger messages get their own name. */
export function describe(entry: FamilyEntry): string {
  if (entry.memo?.startsWith("Gangstapp HCS ledger")) return "Ledger posted on HCS";
  if (entry.memo?.startsWith("Gangstapp Agent Card"))
    return `Card delivered · ${entry.memo.replace("Gangstapp ", "")}`;
  return CATEGORY[entry.category] ?? entry.category;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    minHeight: touch + 12,
    paddingVertical: space.sm,
    paddingHorizontal: space.xs,
    borderBottomWidth: 1,
    borderBottomColor: color.rowBorder,
  },
  middle: { flex: 1, gap: 4 },
  what: { fontFamily: font.uiSemi, color: color.text, fontSize: 14 },
  meta: { flexDirection: "row", alignItems: "center", gap: space.sm },
  when: { fontFamily: font.ui, color: color.textMuted, fontSize: 11 },
  amount: { fontFamily: font.uiBold, fontSize: 14 },
});
