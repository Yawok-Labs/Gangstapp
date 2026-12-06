import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";

import { LedgerRow } from "@/components/ledger";
import { Empty, Header, Loading, Panel, Screen, Unavailable } from "@/components/ui";
import { entryTag, type FamilyEntry } from "@/lib/books";
import { useFamilyData } from "@/lib/family-data";
import { color, font, radius, space } from "@/theme/tokens";

const FILTERS = [
  { key: "all", label: "All", match: () => true },
  { key: "income", label: "Income", match: (e: FamilyEntry) => e.kind === "revenue" },
  { key: "spend", label: "Spending", match: (e: FamilyEntry) => e.kind === "expense" },
  { key: "inputs", label: "Inputs", match: (e: FamilyEntry) => entryTag(e) === "input" },
  {
    key: "cards",
    label: "Cards",
    match: (e: FamilyEntry) =>
      e.category === "fee_delivery" || (e.memo ?? "").includes("Agent Card"),
  },
  { key: "capital", label: "Capital", match: (e: FamilyEntry) => entryTag(e) === "capital" },
] as const;

type FilterKey = (typeof FILTERS)[number]["key"];

export default function Activity() {
  const { remote, refreshing, refresh } = useFamilyData();
  const [filter, setFilter] = useState<FilterKey>("all");
  const entries = useMemo(() => {
    if (remote.state !== "ready") return [];
    const f = FILTERS.find((x) => x.key === filter) ?? FILTERS[0];
    return remote.data.entries.filter((e) => f.match(e));
  }, [remote, filter]);

  return (
    <Screen refreshing={refreshing} onRefresh={() => void refresh()}>
      <Header kicker="Every move, on the record" title="The books" />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filters}
      >
        {FILTERS.map((f) => {
          const active = f.key === filter;
          return (
            <Pressable
              key={f.key}
              onPress={() => setFilter(f.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[styles.filter, active && styles.filterActive]}
            >
              <Text style={[styles.filterText, active && styles.filterTextActive]}>{f.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {remote.state === "loading" ? <Loading /> : null}
      {remote.state === "unavailable" ? (
        <Unavailable
          message={`The books could not be read. ${remote.reason}`}
          onRetry={() => void refresh()}
        />
      ) : null}
      {remote.state === "ready" ? (
        <Panel>
          {entries.length === 0 ? (
            <Empty>Nothing here yet.</Empty>
          ) : (
            entries.map((e) => (
              <LedgerRow key={`${e.agentId}/${e.transactionId}/${e.leg}`} entry={e} />
            ))
          )}
        </Panel>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  filters: { gap: space.sm, paddingRight: space.lg },
  filter: {
    minHeight: 36,
    paddingHorizontal: space.md,
    justifyContent: "center",
    borderWidth: 2,
    borderColor: color.blue700,
    borderRadius: radius.md,
    backgroundColor: color.navy950,
  },
  filterActive: { backgroundColor: color.orange500, borderColor: color.orange500 },
  filterText: {
    fontFamily: font.label,
    color: color.textMuted,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  filterTextActive: { color: color.textInverse },
});
