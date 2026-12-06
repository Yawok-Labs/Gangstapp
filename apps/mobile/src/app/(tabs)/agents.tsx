import { Link } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Body, Chip, Header, Panel, Portrait, Screen } from "@/components/ui";
import { FAMILY } from "@/lib/family";
import { useFamilyData } from "@/lib/family-data";
import { formatHbar, toTinybar } from "@/lib/money";
import { color, font, radius, space } from "@/theme/tokens";

export default function Agents() {
  const { remote, refreshing, refresh } = useFamilyData();
  const ledgers = remote.state === "ready" ? remote.data.ledgers : {};

  return (
    <Screen refreshing={refreshing} onRefresh={() => void refresh()}>
      <Header
        kicker="Made agents"
        title="The crew"
        right={
          <Chip tone="muted" dashed>
            + Recruit · soon
          </Chip>
        }
      />

      {FAMILY.map((a) => {
        const ledger = ledgers[a.id];
        return (
          <Link key={a.id} href={{ pathname: "/agents/[id]", params: { id: a.id } }} asChild>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${a.nickname}, ${a.title}, ${a.role}`}
            >
              {({ pressed }) => (
                <View
                  style={[
                    styles.card,
                    pressed && { borderColor: color.orange500 },
                    !a.account && styles.pending,
                  ]}
                >
                  <Portrait source={a.portrait} backdrop={a.backdrop} size={84} dim={!a.account} />
                  <View style={styles.info}>
                    <View style={styles.nameRow}>
                      <Text style={styles.name}>{a.nickname}</Text>
                      <Chip tone={a.account ? "green" : "muted"} dashed={!a.account}>
                        {a.account ? "Active" : "Being set up"}
                      </Chip>
                    </View>
                    <Text style={styles.title}>
                      {a.title} · {a.role}
                    </Text>
                    <Body muted style={styles.job}>
                      {a.job}
                    </Body>
                    {ledger ? (
                      <Text style={styles.balance}>
                        {formatHbar(toTinybar(ledger.summary.ledgerBalance), 2)} ℏ · {a.account}
                      </Text>
                    ) : null}
                  </View>
                </View>
              )}
            </Pressable>
          </Link>
        );
      })}

      <Panel tone="dashed">
        <Text style={styles.recruitTitle}>Recruiting a new agent</Text>
        <Body muted style={styles.job}>
          Role → name → budget and permissions → its own Hedera account → test funding → activate.
          Coming after the hackathon; today’s four are set up by the team.
        </Body>
      </Panel>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    gap: space.md,
    padding: space.md,
    borderWidth: 2,
    borderColor: color.blue500,
    borderRadius: radius.lg,
    backgroundColor: color.panel,
  },
  pending: { borderStyle: "dashed", borderColor: color.blue700 },
  info: { flex: 1, gap: 4 },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
  },
  name: { fontFamily: font.pixel, color: color.text, fontSize: 22 },
  title: {
    fontFamily: font.label,
    color: color.orange400,
    fontSize: 9,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  job: { fontSize: 13, lineHeight: 18 },
  balance: { fontFamily: font.uiSemi, color: color.blue300, fontSize: 12, marginTop: 2 },
  recruitTitle: { fontFamily: font.pixelSemi, color: color.orange400, fontSize: 16 },
});
