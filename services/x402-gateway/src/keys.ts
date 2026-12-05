import { PrivateKey } from "@hiero-ledger/sdk";

/** Parses a portal key: DER (`302…`), or raw hex with its type (ecdsa | ed25519). */
export function parsePrivateKey(raw: string, type = "ecdsa"): PrivateKey {
  const text = raw.trim().replace(/^0x/, "");
  if (text.startsWith("302")) return PrivateKey.fromStringDer(text);
  if (type === "ed25519") return PrivateKey.fromStringED25519(text);
  if (type === "ecdsa") return PrivateKey.fromStringECDSA(text);
  throw new Error(`key type must be ecdsa or ed25519, got ${type}`);
}
