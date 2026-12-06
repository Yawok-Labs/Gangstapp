import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Redirect, Tabs } from "expo-router";
import type { ComponentProps } from "react";

import { useSession } from "@/lib/session";
import { color, font } from "@/theme/tokens";

type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: "index", title: "Home", icon: "hat-fedora" },
  { name: "agents", title: "Agents", icon: "account-group" },
  { name: "market", title: "Market", icon: "storefront-outline" },
  { name: "activity", title: "Activity", icon: "book-open-variant" },
  { name: "profile", title: "Profile", icon: "account-tie" },
];

export default function TabsLayout() {
  const { welcomed } = useSession();
  if (!welcomed) return <Redirect href="/welcome" />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: color.orange500,
        tabBarInactiveTintColor: color.textMuted,
        tabBarStyle: {
          backgroundColor: color.navy950,
          borderTopColor: color.blue500,
          borderTopWidth: 2,
        },
        tabBarLabelStyle: { fontFamily: font.label, fontSize: 9, letterSpacing: 0.8 },
        sceneStyle: { backgroundColor: color.navy900 },
      }}
    >
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarIcon: ({ color: tint, size }) => (
              <MaterialCommunityIcons name={t.icon} size={size} color={String(tint)} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
