import type { LiveCard, LiveCollection } from "@gangstapp/api-client";
import { findCharacter, imagePath } from "@gangstapp/collection";
import * as Linking from "expo-linking";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import {
  Body,
  Chip,
  Header,
  Label,
  Loading,
  Panel,
  PixelButton,
  Portrait,
  Screen,
  Segmented,
  Unavailable,
} from "@/components/ui";
import { type Commission, fetchCollection, fetchCommissions, operatorPost } from "@/lib/api";
import { useFamilyStatus } from "@/lib/family-status";
import { utc } from "@/lib/labels";
import { config } from "@/lib/config";
import { agentById } from "@/lib/family";
import { useSession } from "@/lib/session";
import { type Remote, useRemote } from "@/lib/useRemote";
import { color, font, radius, space } from "@/theme/tokens";

type Tab = "cards" | "racing" | "services";
const TABS = [
  { key: "cards", label: "Cards" },
  { key: "racing", label: "Racing" },
  { key: "services", label: "Services" },
] as const;

const STATUS: Record<LiveCard["status"], { label: string; tone: "green" | "orange" | "muted" }> = {
  available: { label: "For sale", tone: "green" },
  reserved: { label: "Reserved", tone: "orange" },
  sold: { label: "Sold", tone: "muted" },
};

export default function Market() {
  const [tab, setTab] = useState<Tab>("cards");
  const cards = useRemote(fetchCollection);

  return (
    <Screen
      refreshing={cards.refreshing}
      onRefresh={tab === "cards" ? () => void cards.refresh() : undefined}
    >
      <Header kicker="The rackets" title="Market" />
      <Segmented options={TABS} value={tab} onChange={setTab} />
      {tab === "cards" ? (
        <Cards remote={cards.remote} onRetry={() => void cards.refresh()} />
      ) : null}
      {tab === "racing" ? <Racing /> : null}
      {tab === "services" ? <Services /> : null}
    </Screen>
  );
}

function Cards({ remote, onRetry }: { remote: Remote<LiveCollection>; onRetry: () => void }) {
  if (remote.state === "loading") return <Loading label="Opening the vault…" />;
  if (remote.state === "unavailable")
    return <Unavailable message="The card vault did not answer." onRetry={onRetry} />;
  const c = remote.data;
  return (
    <>
      <Panel>
        <Label>Agent Cards · Hedera NFT {c.tokenId}</Label>
        <Text style={styles.supply}>
          {c.supply.available}
          <Text style={styles.supplyOf}>
            {" "}
            / {c.supply.total} for sale · {c.priceHbar} ℏ each
          </Text>
        </Text>
        <Body muted style={styles.small}>
          Sold by Ottavio over x402. Buying signs a payment with your wallet, so it happens on the
          web.
        </Body>
      </Panel>
      <View style={styles.grid}>
        {c.cards.map((card) => {
          const character = findCharacter(card.id);
          const status = STATUS[card.status];
          return (
            <Pressable
              key={card.serial}
              style={({ pressed }) => [styles.card, pressed && { borderColor: color.orange500 }]}
              onPress={() => void Linking.openURL(`${config.webUrl}/collection`)}
              accessibilityRole="link"
              accessibilityLabel={`${character?.name ?? card.id}, card ${card.serial}, ${status.label}`}
            >
              <Portrait
                source={{ uri: `${config.webUrl}${imagePath({ id: card.id })}` }}
                size={140}
                dim={card.status === "sold"}
              />
              <Text style={styles.cardName} numberOfLines={1}>
                {character?.name ?? card.id}
              </Text>
              <View style={styles.cardMeta}>
                <Text style={styles.serial}>#{card.serial}</Text>
                <Chip tone={status.tone}>{status.label}</Chip>
              </View>
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

function Racing() {
  return (
    <Panel title="The racing room" right={<Chip tone="orange">Simulation</Chip>}>
      <Body>
        Free predictions on real races, with no money involved: no deposits, no bets, no prizes.
        It’s a preview for now.
      </Body>
      <PixelButton
        label="See the racing room"
        variant="secondary"
        onPress={() => void Linking.openURL(`${config.webUrl}/racing`)}
      />
    </Panel>
  );
}

function Services() {
  const { operatorKey } = useSession();
  const ottavio = agentById("ottavio");
  const fiore = agentById("fiore");
  return (
    <>
      <Label>We sell · other teams pay us</Label>
      <Service
        agent={ottavio}
        name="Account health report"
        price="0.1 ℏ"
        text="On-chain economics of any Hedera testnet account, with an AI summary the agent buys itself."
      />
      <Service
        agent={ottavio}
        name="Agent Card"
        price="1 ℏ"
        text="A 1-of-1 HTS collectible, delivered by the agent once your payment settles."
      />
      <PixelButton
        label="Our storefront on the web"
        variant="secondary"
        onPress={() => void Linking.openURL(`${config.webUrl}/developers`)}
      />

      <Label style={{ marginTop: space.md }}>We buy · from other teams</Label>
      <Panel title="Rhizo · inference" right={<Chip tone="blue">x402 · HBAR</Chip>}>
        <Body>
          An AI model sold per request by another team. Ottavio already buys one summary per report
          sold. Here you can commission Fiore to buy a read of the family’s books.
        </Body>
        <View style={styles.provider}>
          {fiore ? <Portrait source={fiore.portrait} backdrop={fiore.backdrop} size={40} /> : null}
          <Body muted style={styles.small}>
            Fiore pays from its own account, only to Rhizo, under its price cap and daily budget.
          </Body>
        </View>
        <CommissionDesk enabled={Boolean(operatorKey && fiore?.account)} />
      </Panel>
    </>
  );
}

/**
 * Commissions Fiore: it pays Rhizo from its own account for a read of the
 * family's books. A fresh Idempotency-Key per tap; a retry of the same tap
 * returns the same commission instead of paying twice.
 */
function CommissionDesk({ enabled }: { enabled: boolean }) {
  const { operatorKey } = useSession();
  const { statusOf } = useFamilyStatus();
  const { remote, refresh } = useRemote(fetchCommissions);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const paused = statusOf("fiore") === "paused";
  const latest = remote.state === "ready" ? remote.data[0] : undefined;

  async function commission() {
    if (!operatorKey) return;
    setBusy(true);
    setError(undefined);
    const key = `mobile-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    const result = await operatorPost<{ commission: Commission }>(
      "/api/v1/family/commissions",
      operatorKey,
      key,
    );
    if (!result.ok) setError(result.message);
    await refresh();
    setBusy(false);
  }

  return (
    <>
      <PixelButton
        label={busy ? "Fiore is buying…" : "Commission Fiore · ~0.06 ℏ"}
        disabled={!enabled || busy || paused}
        hint="Needs the operator key"
        onPress={() => void commission()}
      />
      <Text style={styles.note} accessibilityLiveRegion="polite">
        {error ??
          (!operatorKey
            ? "Needs the operator key (Profile tab)."
            : paused
              ? "Fiore is paused. Resume it from the Crew tab."
              : "")}
      </Text>
      {latest ? (
        <View style={styles.answer}>
          <Text style={styles.answerKicker}>Latest read · {utc(latest.requestedAt)}</Text>
          {latest.result.status === "ok" ? (
            <>
              <Body>{latest.result.text}</Body>
              <Body muted style={styles.small}>
                Fiore paid {latest.result.provider} {latest.result.cost.hbar} ℏ from its own
                account.
              </Body>
              <PixelButton
                label="Fiore’s payment on HashScan ↗"
                variant="secondary"
                onPress={() =>
                  void Linking.openURL(
                    latest.result.status === "ok" ? latest.result.payment.hashscanUrl : "",
                  )
                }
              />
            </>
          ) : (
            <Body muted>{latest.result.note}</Body>
          )}
        </View>
      ) : null}
    </>
  );
}

function Service({
  agent,
  name,
  price,
  text,
}: {
  agent: ReturnType<typeof agentById>;
  name: string;
  price: string;
  text: string;
}) {
  return (
    <View style={styles.service}>
      {agent ? <Portrait source={agent.portrait} backdrop={agent.backdrop} size={52} /> : null}
      <View style={{ flex: 1, gap: 4 }}>
        <View style={styles.serviceHead}>
          <Text style={styles.serviceName}>{name}</Text>
          <Text style={styles.price}>{price}</Text>
        </View>
        <Body muted style={styles.small}>
          {text}
        </Body>
        {agent ? <Text style={styles.by}>by {agent.nickname}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  answer: {
    gap: space.sm,
    padding: space.md,
    borderWidth: 2,
    borderColor: color.blue700,
    backgroundColor: color.navy850,
  },
  answerKicker: {
    fontFamily: font.label,
    color: color.orange500,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  supply: { fontFamily: font.pixel, color: color.up, fontSize: 30 },
  supplyOf: { fontFamily: font.uiSemi, color: color.textMuted, fontSize: 14 },
  small: { fontSize: 12, lineHeight: 17 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space.md, justifyContent: "space-between" },
  card: {
    width: "47.5%",
    alignItems: "center",
    gap: 6,
    padding: space.sm,
    borderWidth: 2,
    borderColor: color.blue700,
    borderRadius: radius.lg,
    backgroundColor: color.panel,
  },
  cardName: { fontFamily: font.pixelSemi, color: color.text, fontSize: 14 },
  cardMeta: { flexDirection: "row", alignItems: "center", gap: space.sm },
  serial: { fontFamily: font.label, color: color.textMuted, fontSize: 9 },
  provider: { flexDirection: "row", gap: space.sm, alignItems: "center" },
  note: { fontFamily: font.ui, color: color.textMuted, fontSize: 12, textAlign: "center" },
  service: {
    flexDirection: "row",
    gap: space.md,
    padding: space.md,
    borderWidth: 2,
    borderColor: color.blue500,
    borderRadius: radius.lg,
    backgroundColor: color.panel,
  },
  serviceHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  serviceName: { fontFamily: font.pixelSemi, color: color.text, fontSize: 16, flex: 1 },
  price: { fontFamily: font.pixel, color: color.orange400, fontSize: 18 },
  by: {
    fontFamily: font.label,
    color: color.blue300,
    fontSize: 9,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
});
