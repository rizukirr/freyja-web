---
title: freyja-brand-identity
date: 2026-12-08
status: approved
---

# freyja-brand-identity: Design

## Problem

Freyja has brand tokens in `src/css/tokens.css`, a five-path emblem in `static/img/logo-mark-dark.svg`, and website imagery under `static/img/`, yet there is no unified FigCraft brand identity document or complete exported SVG logo kit covering every colorway and lockup. Designers and developers working in FigCraft lack reusable master logo components, paint styles, construction rules, color contrast tables, typography specimens, and an editable social card.

## Goals

1. A new FigCraft design document named `freyja` exists in the running FigCraft session and is saved to `brand/freyja.figcraft`, leaving the open `libterm` document untouched.
2. The `freyja` document registers 20 named paint styles from `src/css/tokens.css` covering dark mode surfaces, light mode surfaces, burnished amber accents, inks, and syntax colors, and loads IBM Plex Sans (weights 400, 500, 600) and IBM Plex Mono (weights 400, 500) via `text.loadFont` with zero missing fonts reported by `file.fontReport`.
3. Board `00 / Logo components` contains 8 reusable `COMPONENT` masters built from native `VECTOR` paths of the 5-path Freyja emblem (`Logo/Mark/Primary`, `Logo/Mark/Dark`, `Logo/Mark/Inverse`, `Logo/Mark/Light`, `Logo/Mark/Mono`, `Logo/Lockup/Primary`, `Logo/Lockup/Light`, `Logo/Lockup/Stacked`), each configured with an SVG export setting.
4. Board `01 / Logo and construction`, Board `02 / Color system`, Board `03 / Typography and applications`, and Board `04 / Social Card 1200x630` present the full Freyja visual identity (hero lockup, 480u construction and clearspace diagram, four colorway cards, favicon scaling 64px to 16px, dual-mode color swatches with computed WCAG contrast ratios, IBM Plex type scale, UI grammar primitives, avatars and README badges, and an exportable 1200x630 OG card) with clean visual rendering verified by FigCraft screenshots.
5. All 8 logo components are exported as standalone SVG vector files under `brand/svg/` (`logo-mark-primary.svg`, `logo-mark-dark.svg`, `logo-mark-inverse.svg`, `logo-mark-light.svg`, `logo-mark-mono.svg`, `logo-lockup-primary.svg`, `logo-lockup-light.svg`, `logo-lockup-stacked.svg`) and pass automated validation in `test/figcraft-brand-kit.test.mjs` alongside the existing `npm test` suite.

## Non-goals

Existing website assets in `static/img/`, `docusaurus.config.js`, and `test/brand-identity.test.mjs` stay unchanged. The open `libterm` FigCraft document is read only as a layout reference and is never modified. No new npm packages or external font downloads are added.

## Constraints

All FigCraft reads, edits, exports, and saves go through the FigCraft MCP server attached to `127.0.0.1:7979`.

Every emblem path preserves the 5-path geometry from `static/img/logo-mark-dark.svg` on its 480x480 coordinate space.

Every hex color matches `src/css/tokens.css` verbatim (dark surfaces `#1b2026`, `#22272e`, `#2c333d`, rule `#3c4654`, light surfaces `#f6f7f9`, `#eceff3`, `#e1e6ec`, rule `#cfd6df`, dark accent `#f2aa40` and hover `#f7be66`, light accent `#9a5804` and hover `#7c4602`, semantic amber `#f0946d` and `#9c3f1c`, inks `#eef1f5`, `#c6ced8`, `#9aa5b3`, `#1e242b`, `#38424f`, `#525e6d`, syntax `#8fd4a4`, `#8ec2f0`).

Fonts come from the already-installed `@fontsource/ibm-plex-sans` and `@fontsource/ibm-plex-mono` WOFF files converted to temporary TTF files using Node stdlib `node:zlib`, with zero new dependencies.

Run limits: at most 3 verify rounds, at most $0 on paid runs.

## Approach

Pushback outcome: kept the larger framing (full 5-board brand identity document plus reusable components, paint styles, and exported SVG kit) because the user asked for both vector assets and identity while having the 5-board `libterm` identity sheet open in FigCraft.

A small Node stdlib script (`scripts/extract-plex-ttf.mjs`) decompresses the 5 bundled `@fontsource` WOFF 1.0 files (`IBM Plex Sans` 400, 500, 600 and `IBM Plex Mono` 400, 500) into temporary `.ttf` files so FigCraft can load them through `text.loadFont`.

Each board in the new `freyja` FigCraft document is constructed via FigCraft MCP (`file.new`, `style.create`, `create_node`, `batch`, `export.add`, `file.saveAs`) using `1440px` wide dark slate artboards (`#1b2026` ground, `#22272e` panel cards, `#3c4654` 1px hairline rules, `4px` and `8px` radii) plus the `1200x630` social card frame:

| Board | Dimensions | Contents |
|---|---|---|
| `00 / Logo components` | 1440 x 220 | 8 native vector `COMPONENT` masters (5 marks, 3 lockups), each with SVG export setting |
| `01 / Logo and construction` | 1440 x 1040 | Hero lockup, 480u construction and clearspace grid, 4 colorway cards, favicon scaling (64 to 16px), stacked and navbar lockups |
| `02 / Color system` | 1440 x 1040 | Dark ground and rules, light ground and rules, amber accents and semantic tokens, ink and syntax tokens, WCAG contrast pairings |
| `03 / Typography and applications` | 1440 x 980 | IBM Plex Sans and Mono type scale, UI grammar primitives (navbar, buttons, provider switcher, install box), 0.5x social preview, avatars and README badges |
| `04 / Social Card 1200x630` | 1200 x 630 | Full-resolution editable OG card matching `static/img/social-card.svg` with PNG and SVG export settings |

Once all five boards are built and visually checked, the 8 master components are exported via FigCraft MCP `file.exportSvg` into `brand/svg/`, the document is saved to `brand/freyja.figcraft`, and `test/figcraft-brand-kit.test.mjs` verifies all 8 exported SVGs and the `.figcraft` file.

## Alternatives considered

Importing the existing `static/img/*.svg` files directly with `file.import` into one flat FigCraft page is the laziest option on the ladder. It requires minimal tool calls, yet it omits reusable variant components (inverse, light, monochrome, stacked), paint styles, construction guides, color contrast documentation, typography specimens, and an editable social card.

Driving FigCraft over raw HTTP requests to port 7979 from a standalone Node script would allow one-shot scripted regeneration. It was rejected because the user asked to use the FigCraft MCP server and raw control-port endpoints are outside the sanctioned MCP interface.

## Testing

`test/figcraft-brand-kit.test.mjs` runs under `npm test` and checks that `brand/freyja.figcraft` exists and is non-empty, and that all 8 SVGs in `brand/svg/` exist, declare valid `<svg>` markup with a numeric `viewBox`, contain vector `<path>` elements, contain zero `<image>` or `<script>` tags, parse cleanly through `svgo`, and include their expected brand palette hex colors.

`scripts/extract-plex-ttf.mjs --check` verifies all 5 converted TTF buffers carry valid TrueType headers (`00010000`) and non-zero table counts.

During verification, FigCraft MCP `inspect_document`, `style.list`, `file.fontReport`, `design.audit`, and `screenshot` confirm every board, style, font, and layout renders cleanly with zero missing fonts and no overlapping text.

## Open questions

N/A: all scope, palette, font, and output path choices were resolved from the repository and the running FigCraft reference document.
