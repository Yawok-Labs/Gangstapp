# ADR 0004 — Static landing art

- **Status:** Accepted
- **Date:** 2026-12-05

## Context

The designer delivered the landing illustrations as lossless WebP files: The Don at his desk, the racetrack grandstand, the three racehorses (as one strip and as separate files) and the three agent NFT portraits. The team decided the landing has **no animation**: everything is static.

## Decision

- **No motion on the landing.** Sprite-sheet support was removed from `ArtSlot`/`art.ts`. The twinkling stars, the floating zeppelin and the ticker marquee were removed. The ticker is now a static strip that scrolls horizontally when it overflows; it can take keyboard focus. An e2e test asserts that no element on the page has a CSS animation. The racing countdown is live data and still ticks.
- **One image for the horses.** The landing uses `caballos-pista` as a single `racehorses` asset. The separate horse files existed only so the horses could be animated, so they are not used.
- **Web copies are derived from the designer's sources** (see [docs/design/art-assets.md](../design/art-assets.md)): transparent margins trimmed, the large images downscaled ×2 with nearest-neighbour, and The Don exported as lossy WebP q90. The total weight went from 5.3 MB to about 1.3 MB.
- **Placement sizes live in the registry.** `ART[key].width/height` (scene units) is the only source of an illustration's size; `Scene.tsx` only sets positions.

## Consequences

- Replacing an illustration means re-exporting it with the recipe in `art-assets.md` and, if its aspect ratio changes, updating its size in `art.ts`.
- The designer's full-size sources are not committed to the repo.
- The navbar logo (`art/brand/logo-hat.png`) is still pending; the code-drawn hat stays until it arrives.
