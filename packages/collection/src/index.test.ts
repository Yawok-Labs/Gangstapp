import { describe, expect, it } from "vitest";

import { existsSync } from "node:fs";
import path from "node:path";

import {
  CHARACTERS,
  characterBySerial,
  characterIdFromMetadataUri,
  findCharacter,
  imagePath,
  hip412Metadata,
  MAX_ONCHAIN_METADATA_BYTES,
  MAX_SUPPLY,
  metadataUri,
  mintPlan,
  remainingMints,
} from "./index.ts";

describe("characters", () => {
  it("have unique, URL-safe ids", () => {
    const ids = CHARACTERS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
  });

  it("are 23 one-of-ones numbered 1 to 23", () => {
    expect(CHARACTERS).toHaveLength(23);
    expect(CHARACTERS.map((c) => c.number).sort((a, b) => a - b)).toEqual(
      Array.from({ length: 23 }, (_, i) => i + 1),
    );
  });

  it("each have a portrait in the web app", () => {
    const publicDir = path.resolve(import.meta.dirname, "../../../apps/web/public");
    for (const c of CHARACTERS)
      expect(existsSync(path.join(publicDir, imagePath(c))), c.id).toBe(true);
  });

  it("are found by id", () => {
    expect(findCharacter("the-don")?.name).toBe("The Don");
    expect(findCharacter("nobody")).toBeUndefined();
  });
});

describe("metadataUri", () => {
  it("builds an https URI that fits in HTS metadata", () => {
    const uri = metadataUri("https://gangstapp.example.app", "the-accountant");
    expect(uri).toBe("https://gangstapp.example.app/nft/metadata/the-accountant.json");
    expect(new TextEncoder().encode(uri).length).toBeLessThanOrEqual(MAX_ONCHAIN_METADATA_BYTES);
  });

  it("rejects plain http outside localhost", () => {
    expect(() => metadataUri("http://example.com", "the-don")).toThrow(/https/);
    expect(metadataUri("http://localhost:3000", "the-don")).toContain("localhost");
  });

  it("rejects URIs longer than 100 bytes", () => {
    expect(() => metadataUri(`https://${"a".repeat(90)}.com`, "the-don")).toThrow(/100 bytes/);
  });

  it("round-trips the character id", () => {
    const uri = metadataUri("https://x.example", "the-broker");
    expect(characterIdFromMetadataUri(uri)).toBe("the-broker");
    expect(characterIdFromMetadataUri("https://x.example/nft/metadata/unknown.json")).toBe(
      undefined,
    );
    expect(characterIdFromMetadataUri("ipfs://something")).toBeUndefined();
  });
});

describe("mint plan", () => {
  it("mints in card number order, so serial === number", () => {
    const plan = mintPlan();
    expect(plan).toHaveLength(MAX_SUPPLY);
    expect(plan[0]).toEqual({ serial: 1, characterId: "the-don" });
    expect(plan[3]).toEqual({ serial: 4, characterId: "the-consigliere" });
    for (const item of plan) expect(characterBySerial(item.serial)?.id).toBe(item.characterId);
  });

  it("resumes from the current supply", () => {
    expect(remainingMints(0)).toHaveLength(MAX_SUPPLY);
    expect(remainingMints(5)[0]?.serial).toBe(6);
    expect(remainingMints(MAX_SUPPLY)).toEqual([]);
  });

  it("refuses an impossible supply", () => {
    expect(() => remainingMints(-1)).toThrow();
    expect(() => remainingMints(MAX_SUPPLY + 1)).toThrow();
  });
});

describe("hip412Metadata", () => {
  it("uses absolute image URLs and states that the card has no utility", () => {
    const don = findCharacter("the-don");
    if (!don) throw new Error("missing fixture");
    const doc = hip412Metadata(don, "https://gangstapp.example.app");
    expect(doc.image).toBe("https://gangstapp.example.app/art/agents/the-don.webp");
    expect(doc.format).toBe("HIP412@2.0.0");
    expect(doc.properties.utility).toBe("none");
    expect(doc.description).toContain("Collectible only");
    expect(doc.name).toBe("The Don #001");
    expect(doc.attributes).toContainEqual({ trait_type: "Number", value: "#001" });
  });
});
