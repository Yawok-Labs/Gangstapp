import { publicOrigin } from "@gangstapp/api-client";
import Constants from "expo-constants";

interface Extra {
  apiUrl?: string;
  gatewayUrl?: string;
  webUrl?: string;
}

const extra = (Constants.expoConfig?.extra ?? {}) as Extra;

/** Public endpoints. EXPO_PUBLIC_* overrides app.json (e.g. a local API). */
export const config = {
  apiUrl: publicOrigin(process.env.EXPO_PUBLIC_API_URL ?? extra.apiUrl),
  gatewayUrl: publicOrigin(process.env.EXPO_PUBLIC_GATEWAY_URL ?? extra.gatewayUrl),
  webUrl:
    publicOrigin(process.env.EXPO_PUBLIC_WEB_URL ?? extra.webUrl) ?? "https://gangstapp.vercel.app",
};

export const hashscan = {
  account: (id: string) => `https://hashscan.io/testnet/account/${id}`,
  topic: (id: string) => `https://hashscan.io/testnet/topic/${id}`,
  token: (id: string) => `https://hashscan.io/testnet/token/${id}`,
};
