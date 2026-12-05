# ADR 0002 — Landing page implementation

- **Status:** Accepted (art and motion amended by [ADR 0004](./0004-static-landing-art.md))
- **Date:** 2026-12-04

## Context

The public landing (`apps/web`) has an approved design (`docs/design/reference/landing-desktop.png`). This supersedes the "no final visual design yet" rule in `CLAUDE.md` §14/§20 **for this view only**. Illustrations will come from the designer later.

## Decision

- **Next.js App Router + TypeScript, CSS Modules + CSS variables.** No Tailwind: the layout is a pixel-precise stage driven by one design unit, which is clearer in plain CSS.
- **Design unit `--u`.** One pixel of the 1672×941 reference. Desktop (≥1024×640) sets `--u = min(100vw/1672, 100dvh/941)`, places blocks on the reference grid and never scrolls. Extra width extends the scene; extra height adds sky above the content. Mobile keeps `--u = 1px` and switches to a vertical flow.
- **Scene drawn in code.** SVG with crisp edges, generated from a seeded PRNG (`lib/seededRandom.ts`) so server and client render the same stars/windows.
- **Art registry.** `src/config/art.ts` maps keys to `public/art/*.png`. At build time `resolveArt` checks the file: present → image (unoptimized, pixelated); missing → labelled dashed placeholder. Sprite sheets are supported via `sprite: { frames, fps }`.
- **i18n-ready copy.** All UI strings live in `src/i18n/dictionaries/en.ts`; ESLint `react/jsx-no-literals` blocks string literals in JSX.
- **Sample data** in `src/mocks/landing.ts`, explicitly marked. Racing is a free simulation: chips are demo points, and the panel states "Simulated · no real money" (CLAUDE.md §4.2).
- **Toolchain pins:** TypeScript 6.0 (typescript-eslint and eslint-config-next do not support 7.x yet), ESLint 9 (Next's plugins do not support 10 yet).
- **Tests:** Vitest + Testing Library for units/components; Playwright for e2e (no-scroll and no-clipping checks at 1280×720 → 2560×1440, mobile order, keyboard interaction, reduced motion). Screenshots for visual review are generated locally with `pnpm screenshots` and are not committed.

## Consequences

- Swapping in final art means dropping PNGs into `public/art/` and rebuilding; positions are already set in `components/scene/Scene.tsx`.
- Fonts are provisional (`src/app/fonts.ts`, TODO) until the designer confirms them.
- Some hero copy ("race for rewards", "HIGHER STAKES") and the sample treasury figure in the ticker come from the design and should be reviewed against the testnet/simulation positioning before launch.
