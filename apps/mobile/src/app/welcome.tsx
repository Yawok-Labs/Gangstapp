import { Image } from "expo-image";
import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Body, Chip, PixelButton, Sky, Wordmark } from "@/components/ui";
import { useSession } from "@/lib/session";
import { color, font, radius, space, touch } from "@/theme/tokens";

export default function Welcome() {
  const { enter, setOperatorKey } = useSession();
  const insets = useSafeAreaInsets();
  const [askKey, setAskKey] = useState(false);
  const [key, setKey] = useState("");

  const go = async () => {
    await enter();
    router.replace("/");
  };
  const saveKey = async () => {
    await setOperatorKey(key);
    await go();
  };

  return (
    <Sky>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={[
          styles.wrap,
          { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg },
        ]}
      >
        <View style={styles.top}>
          <Wordmark size={20} />
          <Chip tone="blue">Testnet</Chip>
        </View>

        <View style={styles.hero}>
          <Image
            source={require("../../assets/art/boss-desk.webp")}
            style={styles.art}
            contentFit="contain"
            accessibilityLabel="The Don, a gorilla in a pinstripe suit, at his desk"
          />
          <Text style={styles.kicker}>Your command center</Text>
          <Text style={styles.title} accessibilityRole="header">
            Run the <Text style={{ color: color.orange500 }}>Famiglia.</Text>
          </Text>
          <Body muted style={styles.center}>
            Four AI agents with their own Hedera accounts. They sell, they buy from other teams, and
            they keep honest books.
          </Body>
        </View>

        <View style={styles.actions}>
          {askKey ? (
            <>
              <Text style={styles.inputLabel}>Operator key</Text>
              <TextInput
                value={key}
                onChangeText={setKey}
                placeholder="Paste the family's operator key"
                placeholderTextColor={color.textMuted}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
                accessibilityLabel="Operator key"
              />
              <PixelButton
                label="Unlock and enter"
                onPress={() => void saveKey()}
                disabled={key.trim().length < 16}
              />
              <PixelButton label="Back" variant="secondary" onPress={() => setAskKey(false)} />
            </>
          ) : (
            <>
              <PixelButton
                label="Enter the Famiglia"
                onPress={() => void go()}
                hint="View-only, no login needed"
              />
              <PixelButton
                label="I have an operator key"
                variant="secondary"
                onPress={() => setAskKey(true)}
              />
            </>
          )}
          <Text style={styles.note}>
            Looking needs no login. Spending (pausing an agent, commissioning a job) asks for the
            operator key, checked by our server. HashPack sign-in: coming soon.
          </Text>
        </View>
      </KeyboardAvoidingView>
    </Sky>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: space.lg, justifyContent: "space-between" },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  hero: { alignItems: "center", gap: space.md },
  art: { width: "100%", aspectRatio: 1648 / 912, maxHeight: 240 },
  kicker: {
    fontFamily: font.label,
    color: color.orange500,
    fontSize: 11,
    letterSpacing: 1.5,
    textTransform: "uppercase",
  },
  title: {
    fontFamily: font.pixel,
    color: color.text,
    fontSize: 40,
    lineHeight: 44,
    textAlign: "center",
  },
  center: { textAlign: "center" },
  actions: { gap: space.sm },
  inputLabel: {
    fontFamily: font.label,
    color: color.textMuted,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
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
  note: {
    fontFamily: font.ui,
    color: color.textMuted,
    fontSize: 12,
    lineHeight: 17,
    textAlign: "center",
    marginTop: space.sm,
  },
});
