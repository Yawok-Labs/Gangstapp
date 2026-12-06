import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  type TextStyle,
  View,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { color, font, radius, space, touch } from "@/theme/tokens";

/* ---------- Background: the landing's night sky, static (ADR 0004) ---------- */

// Fixed "stars": deterministic positions, no animation.
const STARS = [
  [8, 6],
  [22, 14],
  [37, 4],
  [51, 11],
  [66, 7],
  [79, 15],
  [92, 5],
  [15, 24],
  [44, 21],
  [71, 26],
  [88, 22],
  [30, 33],
  [60, 36],
  [95, 31],
] as const;

export function Sky({ children }: { children: ReactNode }) {
  return (
    <View style={styles.fill}>
      <LinearGradient
        colors={[color.navy900, color.skyMid, color.skyLow, color.skyHorizon]}
        locations={[0, 0.45, 0.8, 1]}
        style={StyleSheet.absoluteFill}
      />
      {STARS.map(([x, y], i) => (
        <View
          key={i}
          pointerEvents="none"
          style={[styles.star, { left: `${x}%`, top: `${y}%`, opacity: i % 3 === 0 ? 0.55 : 0.25 }]}
        />
      ))}
      {children}
    </View>
  );
}

/* ---------- Screen: sky + safe area + scroll + pull to refresh ---------- */

export function Screen({
  children,
  refreshing,
  onRefresh,
  scroll = true,
}: {
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  scroll?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const padding = { paddingTop: insets.top + space.md, paddingBottom: space.xxl };
  return (
    <Sky>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[styles.content, padding]}
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={refreshing ?? false}
                onRefresh={onRefresh}
                tintColor={color.orange500}
                colors={[color.orange500]}
              />
            ) : undefined
          }
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, padding, styles.fill]}>{children}</View>
      )}
    </Sky>
  );
}

/* ---------- Brand ---------- */

export function Wordmark({ size = 22 }: { size?: number }) {
  return (
    <View style={styles.row}>
      <Image
        source={require("../../assets/art/logo-hat.webp")}
        style={{ width: size * 1.6, height: size * 1.1 }}
        contentFit="contain"
        accessibilityIgnoresInvertColors
      />
      <Text style={[styles.wordmark, { fontSize: size }]}>GANGSTAPP</Text>
    </View>
  );
}

export function Header({
  title,
  kicker,
  right,
}: {
  title: string;
  kicker?: string;
  right?: ReactNode;
}) {
  return (
    <View style={styles.header}>
      <View style={styles.headerTop}>
        <Wordmark size={16} />
        <View style={styles.row}>{right ?? <Chip tone="blue">Testnet</Chip>}</View>
      </View>
      <View style={styles.divider} />
      {kicker ? <Text style={styles.kicker}>{kicker}</Text> : null}
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
    </View>
  );
}

/* ---------- Text ---------- */

export function Label({ children, style }: { children: ReactNode; style?: TextStyle }) {
  return <Text style={[styles.label, style]}>{children}</Text>;
}

export function Body({
  children,
  muted,
  style,
}: {
  children: ReactNode;
  muted?: boolean;
  style?: TextStyle;
}) {
  return <Text style={[styles.body, muted && styles.muted, style]}>{children}</Text>;
}

/* ---------- Containers ---------- */

export function Panel({
  title,
  children,
  right,
  style,
  tone = "blue",
}: {
  title?: string;
  children: ReactNode;
  right?: ReactNode;
  style?: ViewStyle;
  tone?: "blue" | "orange" | "dashed";
}) {
  return (
    <View
      style={[
        styles.panel,
        tone === "orange" && { borderColor: color.orange500 },
        tone === "dashed" && { borderStyle: "dashed", borderColor: color.blue700 },
        style,
      ]}
    >
      {title ? (
        <View style={styles.panelHead}>
          <Text style={styles.panelTitle} accessibilityRole="header">
            {title}
          </Text>
          {right}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function Stat({
  label,
  value,
  tone,
  wide,
}: {
  label: string;
  value: string;
  tone?: "up" | "down" | "orange";
  wide?: boolean;
}) {
  return (
    <View style={[styles.stat, wide && styles.statWide]}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text
        style={[
          styles.statValue,
          tone === "up" && { color: color.up },
          tone === "down" && { color: color.down },
          tone === "orange" && { color: color.orange400 },
        ]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
    </View>
  );
}

export function Grid({ children }: { children: ReactNode }) {
  return <View style={styles.grid}>{children}</View>;
}

/* ---------- Chips ---------- */

type ChipTone = "blue" | "orange" | "green" | "red" | "muted" | "gold" | "violet";
const CHIP: Record<ChipTone, string> = {
  blue: color.blue300,
  orange: color.orange500,
  green: color.up,
  red: color.down,
  muted: color.textMuted,
  gold: color.gold400,
  violet: color.purple500,
};

export function Chip({
  children,
  tone = "muted",
  dashed,
}: {
  children: ReactNode;
  tone?: ChipTone;
  dashed?: boolean;
}) {
  return (
    <View style={[styles.chip, { borderColor: CHIP[tone] }, dashed && { borderStyle: "dashed" }]}>
      <Text style={[styles.chipText, { color: CHIP[tone] }]}>{children}</Text>
    </View>
  );
}

/* ---------- Buttons: solid bottom shadow, pressed moves down (web style) ---------- */

export function PixelButton({
  label,
  onPress,
  variant = "primary",
  disabled,
  hint,
}: {
  label: string;
  onPress?: () => void;
  variant?: "primary" | "secondary";
  disabled?: boolean;
  hint?: string;
}) {
  const primary = variant === "primary";
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled ?? false }}
      accessibilityHint={hint}
      style={styles.buttonWrap}
    >
      {({ pressed }) => (
        <View
          style={[
            styles.buttonShadow,
            { backgroundColor: primary ? color.orange700 : color.blue700 },
            disabled && { opacity: 0.45 },
          ]}
        >
          <View
            style={[
              styles.button,
              primary
                ? { backgroundColor: color.orange500 }
                : { backgroundColor: color.navy800, borderColor: color.blue500, borderWidth: 2 },
              { transform: [{ translateY: pressed && !disabled ? 0 : -4 }] },
            ]}
          >
            <Text style={[styles.buttonText, { color: primary ? color.textInverse : color.text }]}>
              {label}
            </Text>
          </View>
        </View>
      )}
    </Pressable>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
}) {
  return (
    <View style={styles.segmented} accessibilityRole="tablist">
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[styles.segment, active && styles.segmentActive]}
          >
            <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------- Portraits ---------- */

export function Portrait({
  source,
  backdrop,
  size = 48,
  dim,
}: {
  source: number | { uri: string };
  backdrop?: string;
  size?: number;
  dim?: boolean;
}) {
  return (
    <View
      style={[
        styles.portrait,
        { width: size, height: size, backgroundColor: backdrop ?? color.navy800 },
        dim && { opacity: 0.55 },
      ]}
    >
      <Image source={source} style={{ width: size - 4, height: size - 4 }} contentFit="cover" />
    </View>
  );
}

/* ---------- States ---------- */

export function Loading({ label = "Counting the money…" }: { label?: string }) {
  return (
    <View style={styles.state} accessibilityLiveRegion="polite">
      <ActivityIndicator color={color.orange500} />
      <Text style={styles.stateText}>{label}</Text>
    </View>
  );
}

export function Unavailable({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Panel tone="dashed">
      <Text style={styles.stateTitle}>Line’s dead</Text>
      <Body muted>{message} No numbers are shown rather than made-up ones.</Body>
      {onRetry ? (
        <View style={{ marginTop: space.md }}>
          <PixelButton label="Try again" variant="secondary" onPress={onRetry} />
        </View>
      ) : null}
    </Panel>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <View style={styles.state}>
      <Text style={styles.stateText}>{children}</Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.navy900 },
  content: { paddingHorizontal: space.lg, gap: space.lg },
  star: { position: "absolute", width: 2, height: 2, backgroundColor: color.text },
  row: { flexDirection: "row", alignItems: "center", gap: space.sm },
  wordmark: { fontFamily: font.pixel, color: color.orange400, letterSpacing: 1 },
  header: { gap: space.sm },
  headerTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  divider: { height: 2, backgroundColor: color.blue500, marginVertical: space.xs },
  kicker: { fontFamily: font.label, color: color.orange500, fontSize: 11, letterSpacing: 1.5 },
  title: { fontFamily: font.pixel, color: color.text, fontSize: 32, lineHeight: 36 },
  label: {
    fontFamily: font.label,
    color: color.textMuted,
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  body: { fontFamily: font.ui, color: color.text, fontSize: 15, lineHeight: 22 },
  muted: { color: color.textMuted },
  panel: {
    backgroundColor: color.panel,
    borderColor: color.blue500,
    borderWidth: 2,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.md,
  },
  panelHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  panelTitle: { fontFamily: font.pixel, color: color.text, fontSize: 20 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  stat: {
    flexGrow: 1,
    flexBasis: "45%",
    borderColor: color.blue700,
    borderWidth: 2,
    borderRadius: radius.md,
    padding: space.md,
    backgroundColor: color.navy950,
    gap: space.xs,
  },
  statWide: { flexBasis: "100%" },
  statLabel: {
    fontFamily: font.label,
    color: color.textMuted,
    fontSize: 9,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  statValue: { fontFamily: font.uiBold, color: color.text, fontSize: 20 },
  chip: {
    borderWidth: 1.5,
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
    alignSelf: "flex-start",
  },
  chipText: { fontFamily: font.label, fontSize: 9, letterSpacing: 1, textTransform: "uppercase" },
  buttonWrap: { minHeight: touch + 4, alignSelf: "stretch" },
  buttonShadow: { borderRadius: radius.md, marginTop: 4 },
  button: {
    minHeight: touch,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.lg,
  },
  buttonText: { fontFamily: font.pixel, fontSize: 17, letterSpacing: 0.5 },
  segmented: {
    flexDirection: "row",
    borderWidth: 2,
    borderColor: color.blue700,
    borderRadius: radius.md,
    padding: 3,
    backgroundColor: color.navy950,
  },
  segment: {
    flex: 1,
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
  },
  segmentActive: { backgroundColor: color.orange500 },
  segmentText: {
    fontFamily: font.label,
    fontSize: 10,
    color: color.textMuted,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  segmentTextActive: { color: color.textInverse },
  portrait: {
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: color.gold400,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  state: { alignItems: "center", gap: space.sm, paddingVertical: space.xl },
  stateText: {
    fontFamily: font.label,
    color: color.textMuted,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: "uppercase",
    textAlign: "center",
  },
  stateTitle: { fontFamily: font.pixel, color: color.orange400, fontSize: 18 },
});
