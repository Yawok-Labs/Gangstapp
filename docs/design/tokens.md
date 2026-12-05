# Design tokens — landing

Sampled from [`reference/landing-desktop.png`](./reference/landing-desktop.png) (1672×941). Source of truth in code: [`apps/web/src/styles/tokens.css`](../../apps/web/src/styles/tokens.css). Keep both in sync.

> Status: provisional until the designer confirms the palette and fonts.

## Color

| Token                              | Hex                                     | Use                                           |
| ---------------------------------- | --------------------------------------- | --------------------------------------------- |
| `--color-navy-950`                 | `#050820`                               | Deepest fills (chips, countdown, odds boxes)  |
| `--color-navy-900`                 | `#070a2d`                               | Page background, sky top                      |
| `--color-navy-800`                 | `#0c1040`                               | Secondary button fill                         |
| `--color-sky-mid`                  | `#0c0f3a`                               | Sky gradient                                  |
| `--color-sky-low`                  | `#1a1450`                               | Sky gradient, low                             |
| `--color-sky-horizon`              | `#3a1a5e`                               | Sky gradient, horizon purple                  |
| `--color-orange-500`               | `#f8801f`                               | Brand orange: CTAs, active nav, odds, accents |
| `--color-orange-400`               | `#f7a732`                               | Logo wordmark, highlighted brand text         |
| `--color-orange-700`               | `#98450b`                               | Solid shadow under orange buttons             |
| `--color-blue-500`                 | `#2d84f3`                               | Borders, nav divider, network chip            |
| `--color-blue-300`                 | `#88d0f8`                               | Divider highlight, focus ring                 |
| `--color-blue-700`                 | `#184787`                               | Shadow under secondary buttons                |
| `--color-gold-400`                 | `#e8c040`                               | Gold frames (card icon)                       |
| `--color-up`                       | `#4cdb81`                               | Trend ▲, positive ticker values               |
| `--color-down`                     | `#f9575b`                               | Trend ▼                                       |
| `--color-live`                     | `#f04850`                               | LIVE badge                                    |
| `--color-text`                     | `#eceaf6`                               | Primary text                                  |
| `--color-text-muted`               | `#c7c8d1`                               | Secondary text, flat trend                    |
| `--color-lane-1…4`                 | `#fb8327` `#4a84f9` `#5cce8c` `#eaeaf3` | Runner number boxes                           |
| `--color-card-red / mint / violet` | `#c63a32` `#a0e0b0` `#a068d0`           | Agent portrait backdrops                      |
| `--color-chip-10 / 25 / 50 / 100`  | `#b63833` `#3b72e9` `#1d834a` `#a26621` | Demo chips                                    |

Contrast: body text (`#eceaf6`) and orange (`#f8801f`) on `#070a2d` both exceed WCAG AA for normal text; dark text (`#120a05`) is used on orange buttons.

## Typography (provisional — `apps/web/src/app/fonts.ts`)

| Role           | Font                  | Where                                              |
| -------------- | --------------------- | -------------------------------------------------- |
| `--font-pixel` | Pixelify Sans 500–700 | Headline, logo, panel titles, countdown            |
| `--font-label` | Silkscreen 400/700    | Tagline chip, race line, ticker, small caps labels |
| `--font-ui`    | Inter                 | Nav, buttons, runner names, odds, body copy        |

Silkscreen is wider than the label face in the reference, so label sizes are slightly smaller than measured.

## Shape and motion

- Radii: `--radius-sm` 4px, `--radius-md` 6px, `--radius-lg` 10px (panels).
- Buttons: solid bottom shadow (5u), pressed state moves 3u down.
- Pixel art: SVG with `shape-rendering="crispEdges"`, `image-rendering: pixelated`; no soft gradients in drawn shapes (the sky is the only gradient).
- No animation: the landing is static (ADR 0004). Hover/press transitions still honour `prefers-reduced-motion`.

## Design unit

`--u` = one pixel of the 1672×941 reference. On desktop (≥1024×640) it is `min(100vw / 1672, 100dvh / 941)`, so the composition scales to fit without scroll. On mobile it is `1px`.
