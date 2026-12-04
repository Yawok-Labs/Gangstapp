import "server-only";

import { existsSync } from "node:fs";
import path from "node:path";

import { ART, type ArtAsset, type ArtKey } from "@/config/art";

export interface ResolvedArt extends ArtAsset {
  key: ArtKey;
  /** True when the designer's file is present in public/. */
  available: boolean;
}

const DEFAULT_PUBLIC_DIR = path.join(process.cwd(), "public");

/**
 * Looks up an art asset and checks whether its file exists. Runs on the server
 * at render/build time, so dropping a PNG into public/art swaps the placeholder
 * for the image on the next build without code changes.
 */
export function resolveArt(key: ArtKey, publicDir: string = DEFAULT_PUBLIC_DIR): ResolvedArt {
  const asset: ArtAsset = ART[key];
  // Only checked while prerendering; the files themselves are served from public/,
  // so the server bundle must not trace them.
  const available = existsSync(path.join(/* turbopackIgnore: true */ publicDir, asset.src));
  return { ...asset, key, available };
}
