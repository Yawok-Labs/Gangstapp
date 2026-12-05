# Landing art assets

The web copies in `apps/web/public/art/` are derived from the designer's lossless WebP sources. The sources are not committed. To replace an illustration, re-export it with the same recipe and update its size in `apps/web/src/config/art.ts` if the aspect ratio changes.

| Source                              | Web file                        | Processing                       | Size (px) | Placement (scene units) |
| ----------------------------------- | ------------------------------- | -------------------------------- | --------- | ----------------------- |
| `gorila-escritorio.webp` (1672×941) | `hero/boss-desk.webp`           | trim, lossy WebP q90 (alpha 100) | 1650×907  | 800×440                 |
| `hipodromo.webp` (1774×887)         | `scene/racetrack-building.webp` | trim, ×0.5 nearest, lossless     | 749×426   | 520×296                 |
| `caballos-pista.webp` (2194×717)    | `scene/racehorses.webp`         | trim, lossless                   | 1951×368  | 600×113                 |
| `nft-the-don.webp` (1254×1254)      | `agents/the-don.webp`           | ×0.5 nearest, lossless           | 627×627   | 136×136                 |
| `nft-the-accountant.webp`           | `agents/the-accountant.webp`    | ×0.5 nearest, lossless           | 627×627   | 136×136                 |
| `nft-the-broker.webp`               | `agents/the-broker.webp`        | ×0.5 nearest, lossless           | 627×627   | 136×136                 |

Not used: `caballo-1/3/4.webp`. They exist for animation, and the landing is static ([ADR 0004](../decisions/0004-static-landing-art.md)).

## Recipe

- **Trim:** crop to the bounding box of pixels with alpha ≥ 64, plus a 4 px margin. This drops the empty canvas and the faint halo the background removal left behind.
- **Downscale:** only for images that are much larger than their largest on-screen size (about 1.5 × placement at 2560 px wide, ×2 for HiDPI). Always use the nearest-neighbour kernel so pixel edges stay hard.
- **Encode:** lossless WebP (`effort 6`). The Don is the LCP image, so it is lossy q90 with lossless alpha; at 2× zoom no artefacts are visible, and the file drops from 968 KB to 201 KB.
- Rendering never resamples: `ArtSlot` uses `unoptimized` and `image-rendering: pixelated`.

These steps were run with `sharp` 0.35 (`extract` → `resize({ kernel: "nearest" })` → `webp(...)`).

## Pending

- `brand/logo-hat.png` (navbar logo). The code-drawn hat is shown until it arrives.
