import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { router, useLocalSearchParams } from "expo-router";
import * as Linking from "expo-linking";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { describe, LedgerRow } from "@/components/ledger";
import {
  Body,
  Chip,
  Empty,
  Grid,
  Label,
  Loading,
  Panel,
  PixelButton,
  Portrait,
  Screen,
  Segmented,
  Stat,
  Unavailable,
} from "@/components/ui";
import { familyEntries } from "@/lib/books";
import { hashscan } from "@/lib/config";
import { agentById } from "@/lib/family";
import { useFamilyData } from "@/lib/family-data";
import { utc } from "@/lib/labels";
import { formatHbar, toTinybar } from "@/lib/money";
import { useSession } from "@/lib/session";
import { useFamilyStatus } from "@/lib/family-status";
import { operatorPost } from "@/lib/api";
import { StatusChip } from "@/components/status";
import { color, font, space, touch } from "@/theme/tokens";

type Tab = "summary" | "finances" | "logs" | "config";
const TABS = [
  { key: "summary", label: "Summary" },
  { key: "finances", label: "Books" },
  { key: "logs", label: "Logs" },
  { key: "config", label: "Rules" },
] as const;

const h = (value: string, d = 4) => `${formatHbar(toTinybar(value), d)} ℏ`;

export default function AgentDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const agent = agentById(id);
  const { remote, refreshing, refresh } = useFamilyData();
  const [tab, setTab] = useState<Tab>("summary");

  if (!agent) {
    return (
      <Screen>
        <Empty>No agent by that name.</Empty>
      </Screen>
    );
  }
  const ledger = remote.state === "ready" ? remote.data.ledgers[agent.id] : undefined;
  const entries = ledger ? familyEntries([{ agentId: agent.id, entries: ledger.entries }]) : [];
  const lastInput = entries.find((e) => e.category === "x402_input");

  return (
    <Screen refreshing={refreshing} onRefresh={() => void refresh()}>
      <Pressable
        onPress={() => router.back()}
        accessibilityRole="button"
        accessibilityLabel="Back"
        style={styles.back}
        hitSlop={8}
      >
        <MaterialCommunityIcons name="chevron-left" size={22} color={color.blue300} />
        <Text style={styles.backText}>Crew</Text>
      </Pressable>

      <View style={styles.hero}>
        <Portrait
          source={agent.portrait}
          backdrop={agent.backdrop}
          size={112}
          dim={!agent.account}
        />
        <View style={styles.heroText}>
          <Text style={styles.kicker}>
            {agent.title} · {agent.species}
          </Text>
          <Text style={styles.name} accessibilityRole="header">
            {agent.nickname}
          </Text>
          <View style={styles.chips}>
            <StatusChip agent={agent} />
            <Chip tone="blue">{agent.role}</Chip>
          </View>
          {agent.account ? (
            <Pressable
              onPress={() => void Linking.openURL(hashscan.account(agent.account ?? ""))}
              accessibilityRole="link"
            >
              <Text style={styles.account}>{agent.account} on HashScan ↗</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <Body muted>{agent.job}</Body>
      <Segmented options={TABS} value={tab} onChange={setTab} />

      {!agent.account ? (
        <Panel tone="dashed" title="Not on the payroll yet">
          <Body muted>
            {agent.nickname}’s own Hedera testnet account is being created. Until then there are no
            balances to show, and none are made up.
          </Body>
        </Panel>
      ) : remote.state === "loading" ? (
        <Loading />
      ) : !ledger ? (
        <Unavailable
          message="This agent's books could not be read."
          onRetry={() => void refresh()}
        />
      ) : tab === "summary" ? (
        <>
          <Panel title="This agent's take">
            <Grid>
              <Stat label="Revenue" value={h(ledger.summary.revenue.total)} tone="up" />
              <Stat label="Costs" value={h(ledger.summary.expenses.operating)} tone="down" />
              <Stat
                label="Operating profit"
                value={h(ledger.summary.profit.operating)}
                wide
                tone="orange"
              />
              <Stat label="Balance" value={h(ledger.summary.ledgerBalance, 2)} wide />
            </Grid>
          </Panel>
          <Panel title="Last decision">
            {lastInput ? (
              <Body>
                Bought from Rhizo for {h(lastInput.hbar)} on {utc(lastInput.consensusAt)}: right
                payee, price under the cap, inside the daily budget.
              </Body>
            ) : entries[0] ? (
              <Body>
                {describe(entries[0])} · {h(entries[0].hbar)} on {utc(entries[0].consensusAt)}.
              </Body>
            ) : (
              <Body muted>Nothing recorded yet.</Body>
            )}
          </Panel>
          <PauseControl agentId={agent.id} nickname={agent.nickname} />
        </>
      ) : tab === "finances" ? (
        <Panel title="Books">
          <Row label="Revenue from other teams" value={h(ledger.summary.revenue.external)} />
          <Row label="Revenue from our own buyer" value={h(ledger.summary.revenue.team)} />
          <Row label="Swaps (round trips)" value={h(ledger.summary.revenue.roundTrip)} />
          <Row label="Refunds" value={h(ledger.summary.refunds)} />
          <Row label="Inference bought" value={h(ledger.summary.expenses.inference)} />
          <Row label="Operating costs" value={h(ledger.summary.expenses.operating)} />
          <Row label="Operating profit" value={h(ledger.summary.profit.operating)} strong />
          <Row label="One-off setup" value={h(ledger.summary.expenses.setup)} />
          <Row label="Funding (capital)" value={h(ledger.summary.capital.funding)} />
          <Row label="Ledger balance" value={h(ledger.summary.ledgerBalance)} strong />
          <Body muted style={styles.small}>
            The ledger balance equals the account balance on HashScan. Funding is capital, never
            revenue.
          </Body>
        </Panel>
      ) : tab === "logs" ? (
        <Panel title="Movements">
          {entries.length === 0 ? (
            <Empty>Nothing yet.</Empty>
          ) : (
            entries.map((e) => (
              <LedgerRow key={`${e.transactionId}/${e.leg}`} entry={e} showAgent={false} />
            ))
          )}
        </Panel>
      ) : (
        <Panel title="House rules">
          <Label>Enforced in code before any payment</Label>
          {agent.guardrails.map((g) => (
            <View key={g} style={styles.rule}>
              <MaterialCommunityIcons name="shield-check" size={18} color={color.up} />
              <Body style={styles.ruleText}>{g}</Body>
            </View>
          ))}
          <Body muted style={styles.small}>
            The AI only writes text from numbers. It cannot move money or change these rules.
          </Body>
        </Panel>
      )}
    </Screen>
  );
}

/** Pause stops the agent's job before any money moves; resume restores it. */
function PauseControl({ agentId, nickname }: { agentId: string; nickname: string }) {
  const { operatorKey } = useSession();
  const { statusOf, refresh } = useFamilyStatus();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();
  const status = statusOf(agentId);
  const paused = status === "paused";

  async function toggle() {
    if (!operatorKey) return;
    setBusy(true);
    setMessage(undefined);
    const action = paused ? "resume" : "pause";
    const result = await operatorPost<{ status: string }>(
      `/api/v1/family/agents/${agentId}/${action}`,
      operatorKey,
    );
    await refresh();
    setBusy(false);
    setMessage(
      result.ok
        ? paused
          ? `${nickname} is back at work.`
          : `${nickname} is paused: its job stops before any money moves.`
        : result.message,
    );
  }

  return (
    <>
      <PixelButton
        label={busy ? "Sending…" : paused ? `Resume ${nickname}` : `Pause ${nickname}`}
        variant={paused ? "primary" : "secondary"}
        disabled={!operatorKey || busy || status === "unknown"}
        hint={operatorKey ? undefined : "Needs the operator key (Profile)"}
        onPress={() => void toggle()}
      />
      <Text style={styles.note} accessibilityLiveRegion="polite">
        {message ??
          (!operatorKey
            ? "Pausing needs the operator key (Profile tab)."
            : status === "unknown"
              ? "The gateway can’t be reached; status unknown."
              : "")}
      </Text>
    </>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.bookRow}>
      <Text style={[styles.bookLabel, strong && styles.strong]}>{label}</Text>
      <Text style={[styles.bookValue, strong && styles.strong]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", gap: space.xs, flexWrap: "wrap" },
  back: { flexDirection: "row", alignItems: "center", minHeight: touch, alignSelf: "flex-start" },
  backText: {
    fontFamily: font.label,
    color: color.blue300,
    fontSize: 11,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  hero: { flexDirection: "row", gap: space.lg, alignItems: "center" },
  heroText: { flex: 1, gap: 6 },
  kicker: {
    fontFamily: font.label,
    color: color.orange500,
    fontSize: 9,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  name: { fontFamily: font.pixel, color: color.text, fontSize: 34, lineHeight: 38 },
  account: {
    fontFamily: font.uiSemi,
    color: color.blue300,
    fontSize: 13,
    textDecorationLine: "underline",
  },
  note: { fontFamily: font.ui, color: color.textMuted, fontSize: 12, textAlign: "center" },
  small: { fontSize: 12, lineHeight: 17 },
  bookRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: color.rowBorder,
  },
  bookLabel: { fontFamily: font.ui, color: color.textMuted, fontSize: 14, flex: 1 },
  bookValue: { fontFamily: font.uiSemi, color: color.text, fontSize: 14 },
  strong: { fontFamily: font.uiBold, color: color.orange400 },
  rule: { flexDirection: "row", gap: space.sm, alignItems: "flex-start" },
  ruleText: { flex: 1, fontSize: 14 },
});
