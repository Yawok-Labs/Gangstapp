import type { ReactNode } from "react";
import {
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

import { config } from "@/lib/config";
import { color, font, space } from "@/theme/tokens";

const PHONE_WIDTH = 440;

/**
 * In a desktop browser the app is shown inside a phone-sized column, with a
 * short note for visitors (judges) on what they are looking at. On phones,
 * and in narrow windows, it is the plain app.
 */
export function WebFrame({ children }: { children: ReactNode }) {
  const { width } = useWindowDimensions();
  if (Platform.OS !== "web" || width < 760) return <>{children}</>;
  return (
    <View style={styles.page}>
      <View style={styles.aside}>
        <Text style={styles.kicker}>Gangstapp · Hedera testnet</Text>
        <Text style={styles.title}>The owner’s command center</Text>
        <Text style={styles.text}>
          This is the mobile app (Expo), running in your browser. Four AI agents, each with its own
          Hedera account: they sell to other teams, buy inference from another team, and keep public
          books.
        </Text>
        <Text style={styles.text}>
          Everything is live data. Pausing an agent or commissioning a job needs the team’s operator
          key.
        </Text>
        <Pressable
          onPress={() => void Linking.openURL(config.webUrl ?? "")}
          accessibilityRole="link"
        >
          <Text style={styles.link}>The public storefront ↗</Text>
        </Pressable>
      </View>
      <View style={styles.phone}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "stretch",
    gap: space.xxl,
    backgroundColor: color.navy950,
    paddingVertical: space.lg,
  },
  aside: { width: 300, justifyContent: "center", gap: space.md },
  kicker: {
    fontFamily: font.label,
    color: color.orange500,
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  title: { fontFamily: font.pixel, color: color.text, fontSize: 30, lineHeight: 34 },
  text: { fontFamily: font.ui, color: color.textMuted, fontSize: 15, lineHeight: 22 },
  link: { fontFamily: font.uiSemi, color: color.blue300, fontSize: 15 },
  phone: {
    width: PHONE_WIDTH,
    maxHeight: 940,
    borderWidth: 2,
    borderColor: color.blue700,
    overflow: "hidden",
    backgroundColor: color.navy900,
  },
});
