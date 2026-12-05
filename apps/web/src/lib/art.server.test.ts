import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, describe, expect, it } from "vitest";

import { ART } from "@/config/art";

import { resolveArt } from "./art.server";

describe("resolveArt", () => {
  const publicDir = mkdtempSync(path.join(tmpdir(), "gangstapp-art-"));
  afterAll(() => rmSync(publicDir, { recursive: true, force: true }));

  it("marks missing files as unavailable", () => {
    expect(resolveArt("bossDesk", publicDir)).toMatchObject({
      key: "bossDesk",
      available: false,
      src: ART.bossDesk.src,
    });
  });

  it("marks existing files as available", () => {
    const file = path.join(publicDir, ART.theDon.src);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, "");
    expect(resolveArt("theDon", publicDir).available).toBe(true);
  });

  it("every registered asset lives under /art and is a png or webp", () => {
    for (const asset of Object.values(ART)) {
      expect(asset.src).toMatch(/^\/art\/[\w/-]+\.(png|webp)$/);
    }
  });
});
