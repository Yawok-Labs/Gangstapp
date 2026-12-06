import { HCS_LEDGER_TOPIC } from "@gangstapp/api-client";
import Constants from "expo-constants";
import * as Linking from "expo-linking";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { Body, Chip, Header, Label, Panel, PixelButton, Screen } from "@/components/ui";
import { config, hashscan } from "@/lib/config";
import { useSession } from "@/lib/session";
import { color, font, radius, space, touch } from "@/theme/tokens";

export default function Profile() {
  const { operatorKey, setOperatorKey, forgetOperatorKey, leave } = useSession();
  const [draft, setDraft] = useState("");

  const links = [
    { label: "Public storefront", url: config.webUrl },
    { label: "Ledger on the web", url: `${config.webUrl}/ledger` },
    { label: "Ledger on HCS", url: hashscan.topic(HCS_LEDGER_TOPIC) },
    { label: "Developer docs (x402)", url: `${config.webUrl}/developers` },
  ];

  return (
    <Screen>
      <Header kicker="The boss's office" title="Profile" />

      <Panel
        title="Operator"
        right={
          <Chip tone={operatorKey ? "green" : "muted"}>
            {operatorKey ? "Unlocked" : "View-only"}
          </Chip>
        }
      >
        <Body muted style={styles.small}>
          The operator key lets this phone give orders that spend money (pause an agent, commission
          a job). The server checks it; it is stored in the device’s secure storage.
        </Body>
        {operatorKey ? (
          <PixelButton
            label="Forget operator key"
            variant="secondary"
            onPress={() => void forgetOperatorKey()}
          />
        ) : (
          <>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Operator key"
              placeholderTextColor={color.textMuted}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.input}
              accessibilityLabel="Operator key"
            />
            <PixelButton
              label="Unlock"
              disabled={draft.trim().length < 16}
              onPress={() => void setOperatorKey(draft).then(() => setDraft(""))}
            />
          </>
        )}
        <View style={styles.wallet}>
          <Label>HashPack wallet sign-in</Label>
          <Chip tone="orange" dashed>
            Coming soon
          </Chip>
        </View>
      </Panel>

      <Panel title="Network">
        <Row label="Network" value="Hedera testnet" />
        <Row label="Ledger API" value={config.apiUrl ?? "not configured"} />
        <Row label="Gateway" value={config.gatewayUrl ?? "not configured"} />
        <Row label="App version" value={Constants.expoConfig?.version ?? "dev"} />
      </Panel>

      <Panel title="Proof, not promises">
        {links.map((l) => (
          <Pressable
            key={l.url}
            onPress={() => void Linking.openURL(l.url)}
            accessibilityRole="link"
            style={styles.link}
          >
            <Text style={styles.linkText}>{l.label} ↗</Text>
          </Pressable>
        ))}
      </Panel>

      <PixelButton
        label="Leave the Famiglia"
        variant="secondary"
        onPress={() => void leave().then(() => router.replace("/welcome"))}
      />
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  small: { fontSize: 13, lineHeight: 19 },
  input: {
    minHeight: touch,
    borderWidth: 2,
    borderColor: color.blue500,
    borderRadius: radius.md,
    backgroundColor: color.navy950,
    color: color.text,
    paddingHorizontal: space.md,
    fontFamily: font.ui,
    fontSize: 15,
  },
  wallet: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: space.md,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: color.rowBorder,
  },
  rowLabel: { fontFamily: font.ui, color: color.textMuted, fontSize: 14 },
  rowValue: { fontFamily: font.uiSemi, color: color.text, fontSize: 14, flexShrink: 1 },
  link: {
    minHeight: touch,
    justifyContent: "center",
    borderBottomWidth: 1,
    borderBottomColor: color.rowBorder,
  },
  linkText: { fontFamily: font.uiSemi, color: color.blue300, fontSize: 15 },
});
