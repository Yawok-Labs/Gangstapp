import { HCS_LEDGER_TOPIC } from "@gangstapp/api-client";
import { Image } from "expo-image";
import * as Linking from "expo-linking";
import { Link } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { LedgerRow } from "@/components/ledger";
import { StatusChip } from "@/components/status";
import { Body, Header, Loading, Panel, Portrait, Screen, Unavailable } from "@/components/ui";
import { donsWord, isBookkeeping } from "@/lib/books";
import { hashscan } from "@/lib/config";
import { FAMILY } from "@/lib/family";
import { useFamilyData } from "@/lib/family-data";
import { useFamilyStatus } from "@/lib/family-status";
import { formatHbar, sumHbar, toTinybar } from "@/lib/money";
import { color, font, numeric, space } from "@/theme/tokens";

/** Minimum balance an active agent should keep (treasury policy, testnet). */
const RESERVE_TINYBAR = 300_000_000n;

const hbar = (t: bigint, d = 4) => `${formatHbar(t, d)} ℏ`;
const signed = (t: bigint, d = 4) => `${t > 0n ? "+" : ""}${hbar(t, d)}`;

export default function Home() {
  const { remote, refreshing, refresh } = useFamilyData();
  const { statusOf } = useFamilyStatus();
  const working = FAMILY.filter((a) => a.account && statusOf(a.id) === "active").length;

  return (
    <Screen refreshing={refreshing} onRefresh={() => void refresh()}>
      <Header kicker="Command center" title="The Famiglia" />

      {remote.state === "loading" ? <Loading /> : null}
      {remote.state === "unavailable" ? (
        <Unavailable
          message={`The books could not be read. ${remote.reason}`}
          onRetry={() => void refresh()}
        />
      ) : null}

      {remote.state === "ready"
        ? (() => {
            const { books, ledgers, entries } = remote.data;
            const low = FAMILY.filter((a) => {
              const l = ledgers[a.id];
              return l && toTinybar(l.summary.ledgerBalance) < RESERVE_TINYBAR;
            });
            const profitUp = books.operatingProfit > 0n;
            // Lenny's HCS fees would fill the list; Home shows business moves and sums them up.
            const moves = entries.filter((e) => !isBookkeeping(e));
            const bookkeeping = entries.filter(isBookkeeping);
            return (
              <>
                {/* The Don's office: Augusto keeps the treasury. */}
                <View style={styles.office}>
                  <View style={styles.officeGlow} />
                  <View style={styles.bubble} accessibilityRole="text">
                    <Text style={styles.bubbleWho}>Augusto · The Don</Text>
                    <Text style={styles.bubbleText}>“{donsWord(books)}”</Text>
                    <View style={styles.bubbleTail} />
                  </View>
                  <Image
                    source={require("../../../assets/art/boss-desk.webp")}
                    style={styles.desk}
                    contentFit="contain"
                    accessibilityLabel="Augusto, the Don, a gorilla in a pinstripe suit, at his desk"
                  />
                  <View style={styles.treasury}>
                    <Text style={styles.treasuryLabel}>Family treasury</Text>
                    <Text
                      style={styles.balance}
                      accessibilityLabel={`${formatHbar(books.balance, 2)} HBAR`}
                    >
                      {formatHbar(books.balance, 2)}
                      <Text style={styles.balanceUnit}> ℏ</Text>
                    </Text>
                    <Text style={styles.treasuryNote}>
                      Sum of four Hedera accounts · test HBAR, no real value
                    </Text>
                  </View>
                </View>

                <View style={styles.kpis}>
                  <Kpi
                    label="Operating profit"
                    value={signed(books.operatingProfit, 2)}
                    tone={profitUp ? color.up : color.down}
                  />
                  <Kpi
                    label="Outside sales"
                    value={books.salesExternal.toString()}
                    tone={books.salesExternal > 0 ? color.up : color.textMuted}
                  />
                  <Kpi
                    label="Crew at work"
                    value={`${working.toString()}/4`}
                    tone={color.blue300}
                  />
                </View>

                {low.length > 0 || books.revenueExternal === 0n ? (
                  <Panel title="Word on the street" tone="dashed">
                    {books.revenueExternal === 0n ? (
                      <Alert text="No outside customer yet: only other teams' payments count as real revenue." />
                    ) : null}
                    {low.map((a) => (
                      <Alert key={a.id} text={`${a.nickname} is below the minimum reserve.`} />
                    ))}
                  </Panel>
                ) : null}

                <Panel
                  title="The crew"
                  right={
                    <Link href="/agents" asChild>
                      <Pressable accessibilityRole="link" hitSlop={12}>
                        <Text style={styles.link}>All agents ›</Text>
                      </Pressable>
                    </Link>
                  }
                >
                  <View style={styles.crew}>
                    {FAMILY.map((a) => {
                      const ledger = ledgers[a.id];
                      return (
                        <Link
                          key={a.id}
                          href={{ pathname: "/agents/[id]", params: { id: a.id } }}
                          asChild
                        >
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`${a.nickname}, ${a.title}, ${a.role}`}
                            style={styles.memberSlot}
                          >
                            {({ pressed }) => (
                              <View style={[styles.member, pressed && styles.memberPressed]}>
                                <Portrait
                                  source={a.portrait}
                                  backdrop={a.backdrop}
                                  size={52}
                                  dim={!a.account}
                                />
                                <View style={styles.memberInfo}>
                                  <Text style={styles.memberName}>{a.nickname}</Text>
                                  <Text style={styles.memberRole}>{a.role}</Text>
                                  <Text style={styles.memberBalance}>
                                    {ledger
                                      ? hbar(toTinybar(ledger.summary.ledgerBalance), 2)
                                      : "—"}
                                  </Text>
                                  <StatusChip agent={a} compact />
                                </View>
                              </View>
                            )}
                          </Pressable>
                        </Link>
                      );
                    })}
                  </View>
                </Panel>

                <View style={styles.shortcuts}>
                  <Shortcut label="The take" detail="Revenue & costs" href="/activity" />
                  <Shortcut label="Commission" detail="Send Fiore shopping" href="/market" />
                  <Shortcut
                    label="Books on HCS"
                    detail="Public, by Lenny ↗"
                    onPress={() => void Linking.openURL(hashscan.topic(HCS_LEDGER_TOPIC))}
                  />
                </View>

                <Panel
                  title="Latest moves"
                  right={
                    <Link href="/activity" asChild>
                      <Pressable accessibilityRole="link" hitSlop={12}>
                        <Text style={styles.link}>All ›</Text>
                      </Pressable>
                    </Link>
                  }
                >
                  <View>
                    {moves.slice(0, 5).map((e) => (
                      <LedgerRow key={`${e.agentId}/${e.transactionId}/${e.leg}`} entry={e} />
                    ))}
                  </View>
                  {bookkeeping.length > 0 ? (
                    <Body muted style={styles.small}>
                      Plus {bookkeeping.length.toString()} recent ledger postings on HCS (
                      {hbar(sumHbar(bookkeeping.map((e) => e.hbar)), 4)} in fees), listed in
                      Activity.
                    </Body>
                  ) : null}
                  <Body muted style={styles.small}>
                    Costs {hbar(books.operatingCosts, 2)} · inference {hbar(books.inference, 2)} ·
                    one-off setup {hbar(books.setup, 2)} kept apart.
                  </Body>
                </Panel>
              </>
            );
          })()
        : null}
    </Screen>
  );
}

function Kpi({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <View style={styles.kpi}>
      <Text style={[styles.kpiValue, { color: tone }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.kpiLabel}>{label}</Text>
    </View>
  );
}

function Shortcut({
  label,
  detail,
  href,
  onPress,
}: {
  label: string;
  detail: string;
  href?: "/activity" | "/market";
  onPress?: () => void;
}) {
  const body = (
    <Pressable accessibilityRole={href ? "link" : "button"} onPress={onPress} style={{ flex: 1 }}>
      {({ pressed }) => (
        <View style={[styles.shortcut, pressed && styles.memberPressed]}>
          <Text style={styles.shortcutLabel}>{label}</Text>
          <Text style={styles.shortcutDetail}>{detail}</Text>
        </View>
      )}
    </Pressable>
  );
  return href ? (
    <Link href={href} asChild>
      {body}
    </Link>
  ) : (
    body
  );
}

function Alert({ text }: { text: string }) {
  return (
    <View style={styles.alert}>
      <Text style={styles.alertMark}>!</Text>
      <Body style={styles.alertText}>{text}</Body>
    </View>
  );
}

const label = {
  fontFamily: font.label,
  fontSize: 9,
  letterSpacing: 1,
  textTransform: "uppercase",
} as const;

const styles = StyleSheet.create({
  office: {
    borderWidth: 2,
    borderColor: color.orange500,
    backgroundColor: color.purple700,
    overflow: "hidden",
    paddingTop: space.md,
  },
  officeGlow: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: "55%",
    backgroundColor: color.navy950,
    opacity: 0.55,
  },
  bubble: {
    alignSelf: "flex-end",
    maxWidth: "62%",
    marginRight: space.md,
    marginBottom: -space.sm,
    zIndex: 2,
    backgroundColor: color.text,
    borderWidth: 2,
    borderColor: color.textInverse,
    paddingHorizontal: space.sm,
    paddingVertical: 6,
    gap: 2,
  },
  bubbleWho: { ...label, color: color.orange700, fontSize: 8 },
  bubbleText: { fontFamily: font.uiSemi, color: color.textInverse, fontSize: 13, lineHeight: 17 },
  bubbleTail: {
    position: "absolute",
    bottom: -8,
    left: space.lg,
    width: 12,
    height: 12,
    backgroundColor: color.text,
    borderRightWidth: 2,
    borderBottomWidth: 2,
    borderColor: color.textInverse,
    transform: [{ rotate: "45deg" }],
  },
  desk: { width: "100%", aspectRatio: 1648 / 912 },
  treasury: {
    backgroundColor: color.navy950,
    borderTopWidth: 2,
    borderTopColor: color.orange500,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    gap: 2,
  },
  treasuryLabel: { ...label, color: color.orange400, fontSize: 10, letterSpacing: 1.2 },
  balance: { ...numeric, color: color.text, fontSize: 42, lineHeight: 48, letterSpacing: -0.5 },
  balanceUnit: { color: color.orange400, fontSize: 30 },
  treasuryNote: { fontFamily: font.ui, color: color.textMuted, fontSize: 12 },
  kpis: { flexDirection: "row", gap: space.sm },
  kpi: {
    flex: 1,
    borderWidth: 2,
    borderColor: color.blue700,
    backgroundColor: color.panel,
    paddingVertical: space.md,
    paddingHorizontal: space.sm,
    alignItems: "center",
    gap: 4,
  },
  kpiValue: { ...numeric, fontSize: 20 },
  kpiLabel: { ...label, color: color.textMuted, textAlign: "center" },
  small: { fontSize: 12, lineHeight: 17, marginTop: space.sm },
  link: { ...label, color: color.blue300, fontSize: 10 },
  crew: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: space.sm,
  },
  member: {
    flexDirection: "row",
    gap: space.sm,
    alignItems: "center",
    borderWidth: 2,
    borderColor: color.rowBorder,
    backgroundColor: color.navy850,
    padding: space.sm,
    flex: 1,
  },
  memberSlot: { width: "48.5%" },
  memberPressed: { borderColor: color.orange500 },
  memberInfo: { flex: 1, gap: 2, alignItems: "flex-start" },
  memberName: { fontFamily: font.pixelSemi, color: color.text, fontSize: 15 },
  memberRole: { ...label, color: color.textMuted, fontSize: 8 },
  memberBalance: { ...numeric, color: color.text, fontSize: 14 },
  shortcuts: { flexDirection: "row", gap: space.sm },
  shortcut: {
    flex: 1,
    minHeight: 64,
    borderWidth: 2,
    borderColor: color.orange700,
    backgroundColor: color.navy800,
    padding: space.sm,
    gap: 4,
    justifyContent: "center",
  },
  shortcutLabel: { fontFamily: font.pixelSemi, color: color.orange400, fontSize: 14 },
  shortcutDetail: { fontFamily: font.ui, color: color.textMuted, fontSize: 11 },
  alert: { flexDirection: "row", gap: space.sm, alignItems: "flex-start" },
  alertMark: { fontFamily: font.pixel, color: color.orange500, fontSize: 16, width: 14 },
  alertText: { flex: 1, fontSize: 13, lineHeight: 19 },
});
