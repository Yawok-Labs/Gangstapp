import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import { PixelifySans_600SemiBold } from "@expo-google-fonts/pixelify-sans/600SemiBold";
import { PixelifySans_700Bold } from "@expo-google-fonts/pixelify-sans/700Bold";
import { Silkscreen_400Regular } from "@expo-google-fonts/silkscreen/400Regular";
import { Silkscreen_700Bold } from "@expo-google-fonts/silkscreen/700Bold";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";

import { WebFrame } from "@/components/web-frame";
import { FamilyDataProvider } from "@/lib/family-data";
import { FamilyStatusProvider } from "@/lib/family-status";
import { SessionProvider, useSession } from "@/lib/session";
import { color } from "@/theme/tokens";

void SplashScreen.preventAutoHideAsync();

function Navigator() {
  const { ready } = useSession();
  const [fontsLoaded, fontError] = useFonts({
    PixelifySans_600SemiBold,
    PixelifySans_700Bold,
    Silkscreen_400Regular,
    Silkscreen_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  const loaded = (fontsLoaded || fontError !== null) && ready;

  useEffect(() => {
    if (loaded) void SplashScreen.hideAsync();
  }, [loaded]);

  if (!loaded) return null;
  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: color.navy900 },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="welcome" options={{ animation: "fade" }} />
        <Stack.Screen name="agents/[id]" />
        <Stack.Screen
          name="tx/[id]"
          options={{
            presentation: "formSheet",
            sheetAllowedDetents: [0.6, 0.9],
            sheetGrabberVisible: true,
            contentStyle: { backgroundColor: color.navy850 },
          }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SessionProvider>
      <FamilyDataProvider>
        <FamilyStatusProvider>
          <WebFrame>
            <Navigator />
          </WebFrame>
        </FamilyStatusProvider>
      </FamilyDataProvider>
    </SessionProvider>
  );
}
