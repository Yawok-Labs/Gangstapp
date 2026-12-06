import { HCS_LEDGER_TOPIC } from "@gangstapp/api-client";
import * as Linking from "expo-linking";
import { useLocalSearchParams } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { describe } from "@/components/ledger";
import { Body, Chip, Empty, PixelButton } from "@/components/ui";
import { entryTag, isOutflow } from "@/lib/books";
import { hashscan } from "@/lib/config";
import { agentById } from "@/lib/family";
import { useFamilyData } from "@/lib/family-data";
import { TAG, utc } from "@/lib/labels";
import { formatHbar, toTinybar } from "@/lib/money";
import { color, font, numeric, space } from "@/theme/tokens";

/** Transaction sheet (wireframe 18): amount, status, counterparty, proofs. */
export default function TransactionSheet() {
  const {
    id,
    leg,
    agent: agentId,
  } = useLocalSearchParams<{
    id: string;
    leg?: string;
    agent?: string;
  }>();
  const { remote } = useFamilyData();
  const entry =
    remote.state === "ready"
      ? remote.data.entries.find(
          (e) =>
            e.transactionId === id &&
            (!leg || e.leg === leg) &&
            (!agentId || e.agentId === agentId),
        )
      : undefined;
  if (!entry) return <Empty>Transaction not found in the books.</Empty>;

  const agent = agentById(entry.agentId);
  const tag = TAG[entryTag(entry)];
  const out = isOutflow(entry);

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <Text style={styles.kicker}>{describe(entry)}</Text>
      <Text style={[styles.amount, { color: out ? color.down : color.up }]}>
        {out ? "−" : "+"}
        {formatHbar(toTinybar(entry.hbar))} ℏ
      </Text>
      <View style={styles.chips}>
        <Chip tone={tag.tone}>{tag.label}</Chip>
        <Chip tone="green">Confirmed on-chain</Chip>
        <Chip tone="blue">Testnet</Chip>
      </View>

      <Field label="Agent" value={agent ? `${agent.nickname} (${agent.title})` : entry.agentId} />
      <Field label="When" value={utc(entry.consensusAt)} />
      <Field label="Asset" value="HBAR (test, no real value)" />
      <Field
        label="Counterparty"
        value={
          entry.counterparty
            ? `${entry.counterparty}${entry.counterpartyIsTeam ? " · our team" : ""}`
            : "— (network fee)"
        }
      />
      {entry.memo ? <Field label="Memo" value={entry.memo} /> : null}
      <Field label="Transaction" value={entry.transactionId} mono />

      <View style={styles.buttons}>
        <PixelButton
          label="Open on HashScan ↗"
          onPress={() => void Linking.openURL(entry.hashscanUrl)}
        />
        <PixelButton
          label="Ledger topic on HCS ↗"
          variant="secondary"
          onPress={() => void Linking.openURL(hashscan.topic(HCS_LEDGER_TOPIC))}
        />
      </View>
      <Body muted style={styles.small}>
        Amounts in HBAR only; no exchange rate is applied.
      </Body>
    </ScrollView>
  );
}

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={[styles.fieldValue, mono && styles.mono]} selectable>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: space.lg, gap: space.md, backgroundColor: color.navy850 },
  kicker: {
    fontFamily: font.label,
    color: color.orange500,
    fontSize: 11,
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  amount: { ...numeric, fontSize: 34, letterSpacing: -0.5 },
  chips: { flexDirection: "row", gap: space.sm, flexWrap: "wrap" },
  field: { gap: 2, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: color.rowBorder },
  fieldLabel: {
    fontFamily: font.label,
    color: color.textMuted,
    fontSize: 9,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  fieldValue: { fontFamily: font.uiMedium, color: color.text, fontSize: 15 },
  mono: { fontSize: 13 },
  buttons: { gap: space.sm, marginTop: space.sm },
  small: { fontSize: 12, textAlign: "center" },
});
