import { Link } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { LedgerRow } from "@/components/ledger";
import {
  Body,
  Chip,
  Grid,
  Header,
  Loading,
  Panel,
  Portrait,
  Screen,
  Stat,
  Unavailable,
} from "@/components/ui";
import { FAMILY } from "@/lib/family";
import { useFamilyData } from "@/lib/family-data";
import { formatHbar, toTinybar } from "@/lib/money";
import { color, font, space } from "@/theme/tokens";

/** Minimum balance an active agent should keep (treasury policy, testnet). */
const RESERVE_TINYBAR = 500_000_000n;

const hbar = (t: bigint, d = 4) => `${formatHbar(t, d)} ℏ`;

export default function Home() {
  const { remote, refreshing, refresh } = useFamilyData();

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
            const pending = FAMILY.filter((a) => !a.account);
            const low = FAMILY.filter((a) => {
              const l = ledgers[a.id];
              return l && toTinybar(l.summary.ledgerBalance) < RESERVE_TINYBAR;
            });
            return (
              <>
                <Panel tone="orange">
                  <Text style={styles.balanceLabel}>Family treasury · HBAR</Text>
                  <Text
                    style={styles.balance}
                    accessibilityLabel={`${formatHbar(books.balance, 2)} HBAR`}
                  >
                    {formatHbar(books.balance, 2)}
                    <Text style={styles.balanceUnit}> ℏ</Text>
                  </Text>
                  <Body muted style={styles.small}>
                    Rebuilt from each agent’s own Hedera account. Test HBAR has no real value.
                  </Body>
                </Panel>

                <Panel title="The take">
                  <Grid>
                    <Stat label="From other teams" value={hbar(books.revenueExternal)} tone="up" />
                    <Stat label="From our own buyer" value={hbar(books.revenueTeam)} />
                    <Stat label="Inference bought" value={hbar(books.inference)} tone="orange" />
                    <Stat label="Operating costs" value={hbar(books.operatingCosts)} tone="down" />
                    <Stat
                      label="Operating profit"
                      value={hbar(books.operatingProfit)}
                      tone={books.operatingProfit >= 0n ? "up" : "down"}
                      wide
                    />
                  </Grid>
                  <Body muted style={styles.small}>
                    {books.salesTotal} sales · {books.salesExternal} to other teams. One-off setup (
                    {hbar(books.setup, 2)}) is kept apart.
                  </Body>
                </Panel>

                {books.revenueExternal === 0n || pending.length > 0 || low.length > 0 ? (
                  <Panel title="Word on the street" tone="dashed">
                    {books.revenueExternal === 0n ? (
                      <Alert text="No outside customer yet: only other teams' payments count as real revenue." />
                    ) : null}
                    {low.map((a) => (
                      <Alert key={a.id} text={`${a.nickname} is below the minimum reserve.`} />
                    ))}
                    {pending.length > 0 ? (
                      <Alert
                        text={`${pending.map((a) => a.nickname).join(", ")}: Hedera accounts being set up.`}
                      />
                    ) : null}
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
                    {FAMILY.map((a) => (
                      <Link
                        key={a.id}
                        href={{ pathname: "/agents/[id]", params: { id: a.id } }}
                        asChild
                      >
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`${a.nickname}, ${a.title}`}
                          style={styles.member}
                        >
                          <Portrait
                            source={a.portrait}
                            backdrop={a.backdrop}
                            size={60}
                            dim={!a.account}
                          />
                          <Text style={styles.memberName}>{a.nickname}</Text>
                          <Chip tone={a.account ? "green" : "muted"} dashed={!a.account}>
                            {a.account ? "Active" : "Setup"}
                          </Chip>
                        </Pressable>
                      </Link>
                    ))}
                  </View>
                </Panel>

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
                    {entries.slice(0, 5).map((e) => (
                      <LedgerRow key={`${e.agentId}/${e.transactionId}/${e.leg}`} entry={e} />
                    ))}
                  </View>
                </Panel>
              </>
            );
          })()
        : null}
    </Screen>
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

const styles = StyleSheet.create({
  balanceLabel: {
    fontFamily: font.label,
    color: color.orange400,
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  balance: { fontFamily: font.pixel, color: color.text, fontSize: 44, lineHeight: 48 },
  balanceUnit: { color: color.orange400, fontSize: 30 },
  small: { fontSize: 12, lineHeight: 17 },
  link: {
    fontFamily: font.label,
    color: color.blue300,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  crew: { flexDirection: "row", justifyContent: "space-between" },
  member: { alignItems: "center", gap: 6 },
  memberName: { fontFamily: font.pixelSemi, color: color.text, fontSize: 14 },
  alert: { flexDirection: "row", gap: space.sm, alignItems: "flex-start" },
  alertMark: { fontFamily: font.pixel, color: color.orange500, fontSize: 16, width: 14 },
  alertText: { flex: 1, fontSize: 13, lineHeight: 19 },
});
