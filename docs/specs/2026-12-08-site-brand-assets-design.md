---
title: site-brand-assets
date: 2026-12-08
status: approved
---

# site-brand-assets: Design

## Problem

The Freyja brand identity document and eight pure-vector SVG exports live under `brand/` from PR #43, while the Docusaurus website still serves the earlier hand-written SVG and PNG assets in `static/img/` and `docusaurus.config.js`. Replacing the website icons, logos, wordmarks, and social card with the new FigCraft-exported vector assets makes FigCraft the single visual source of truth for the live site.

## Goals

1. Every FigCraft logo mark and lockup component in `brand/freyja.figcraft` exports without `<defs>` or `id` attributes (by disabling unnecessary `clip` on rounded badge frames whose 10% inset emblem sits inside the border), and the updated `brand/svg/*.svg` kit plus `brand/freyja.figcraft` are saved cleanly.
2. All website vector identity assets in `static/img/` are replaced with the new FigCraft-exported pure-vector SVGs (`logo-mark.svg` from `Logo/Mark/Primary`, `logo-mark-dark.svg` from `Logo/Mark/Dark`, `logo-wordmark.svg` from `Logo/Lockup/Light`, `logo-wordmark-dark.svg` from `Logo/Lockup/Primary`, `social-card.svg` from Board `04 / Social Card 1200x630`, and new favicon filename `freyja-icon.svg` from `Logo/Mark/Primary`), each containing zero `<defs>`, zero `id` attributes, zero `<text>`, zero `<image>`, and zero `<script>` elements.
3. Deterministic PNG exports (`static/img/social-card.png` at 1200x630 and new Apple touch icon filename `static/img/freyja-touch-icon.png` at 180x180) are generated from the new FigCraft-exported SVGs via `scripts/build-brand-assets.mjs` (`npm run build:brand`) and match their exact dimensions.
4. `docusaurus.config.js` wires the new icon filenames (`favicon: 'img/freyja-icon.svg'` and `apple-touch-icon` pointing to `img/freyja-touch-icon.png`) alongside the updated logo marks and social card, and `README.md` documents the updated asset list and `brand/freyja.figcraft` source.
5. `test/brand-identity.test.mjs`, `test/figcraft-brand-kit.test.mjs`, `npm test`, `npm run build`, and `scripts/check-browser.mjs` (updated for `freyja-icon.svg` and `freyja-touch-icon.png`) all pass with zero errors.

## Non-goals

Site layout, CSS tokens in `src/css/tokens.css`, page copy, and documentation diagrams under `static/img/diagrams/` stay unchanged. Legacy files `static/img/favicon.svg`, `static/img/freyja-favicon.svg`, and `static/img/apple-touch-icon.png` are removed only if unreferenced, or replaced cleanly without leaving broken links; `test/diagrams.test.mjs` continues passing unchanged. No new npm packages are added.

## Constraints

Under `trailingSlash: true`, replacing a favicon or static icon must use a new `.svg` or `.png` filename (`img/freyja-icon.svg` and `img/freyja-touch-icon.png`) rather than reusing the old filename or appending a query string (`AGENTS.md`).

All FigCraft edits and exports go through the FigCraft MCP server on `127.0.0.1:7979` targeting document `freyja` (`id: 3`), never modifying `libterm` (`id: 2`).

Every SVG placed in `static/img/` must be standalone, inline-safe (no `<defs>`, no `id=`, no `<script>`, no `<image>`), parse cleanly through `svgo`, and carry the exact Freyja palette hex colors from `src/css/tokens.css`.

Run limits: at most 3 verify rounds, at most $0 on paid runs.

## Approach

Pushback outcome: kept the full website asset replacement (all marks, outlined wordmarks, new favicon and touch icon filenames, social card SVG and PNG, build script, unit tests, browser check, and README) because the user asked to change assets, icon, and identity assets using the new one.

First, turn off `clip` on the six rounded badge frames in `freyja` (`Logo/Mark/Primary`, `Logo/Mark/Inverse`, `Logo/Mark/Light`, `Logo/Mark/Mono`, and the `Badge` frames inside `Logo/Lockup/Light` and `Logo/Lockup/Stacked`) plus Board `04 / Social Card 1200x630` if it emits `<clipPath>`, save `brand/freyja.figcraft`, and re-export all 8 `brand/svg/*.svg` files plus `static/img/social-card.svg` via FigCraft MCP `file.exportSvg` with `svgOutlineText: true`.

Second, copy the clean pure-vector exports into `static/img/` (`logo-mark.svg`, `logo-mark-dark.svg`, `logo-wordmark.svg`, `logo-wordmark-dark.svg`, `freyja-icon.svg`, `social-card.svg`), add `role="img"` and `aria-label` attributes on each `<svg>` root (or strip any unused `<clipPath>` if Board 04 emits one), and update `scripts/build-brand-assets.mjs` so `npm run build:brand` renders `static/img/social-card.png` (1200x630) from `static/img/social-card.svg` and `static/img/freyja-touch-icon.png` (180x180) from `static/img/logo-mark.svg` on a `#22272e` square canvas.

Third, wire `freyja-icon.svg` and `freyja-touch-icon.png` in `docusaurus.config.js`, update `README.md`, `test/brand-identity.test.mjs`, and `scripts/check-browser.mjs` to assert the new filenames and pure-vector outlined SVG invariants, and remove the superseded icon files (`static/img/freyja-favicon.svg` and `static/img/apple-touch-icon.png`).

## Alternatives considered

Copying only `logo-mark-primary.svg` and `logo-mark-dark.svg` into `static/img/` without updating the favicon, Apple touch icon, wordmarks, or social card is smaller on the ladder. It leaves the site split between old and new assets and ignores the user's request to update the icon and identity assets together.

Exporting PNGs directly from FigCraft without updating `scripts/build-brand-assets.mjs` would save editing one script. It was rejected because `npm run build:brand` would then overwrite the new PNGs with the old hardcoded inline paths.

## Testing

`npm run build:brand` regenerates `static/img/social-card.png` (1200x630) and `static/img/freyja-touch-icon.png` (180x180) and asserts exact PNG IHDR dimensions.

`npm test` runs `test/brand-identity.test.mjs` (validating all new `static/img/` SVGs, PNGs, and `docusaurus.config.js` wiring), `test/figcraft-brand-kit.test.mjs`, `test/diagrams.test.mjs`, and `test/low-level-calls.test.mjs`.

`npm run build` builds the production site cleanly, and `scripts/check-browser.mjs` verifies against `docusaurus serve` that the live navbar logos, footer logos, `freyja-icon.svg` favicon (HTTP 200, `image/svg+xml`), `freyja-touch-icon.png`, and `social-card.png` load cleanly across light and dark modes with zero page errors.

## Open questions

N/A: icon filenames, light/dark logo pairing, and FigCraft source document are settled by `AGENTS.md`, `docusaurus.config.js`, and PR #43.
