---
title: brand-identity
date: 2026-11-29
status: approved
---

# Brand identity: design

## Problem

The Freyja website has a cohesive warm-paper and forest-green documentation palette, but it lacks a real brand mark and complete visual identity. The browser tab uses a minimal placeholder letter `f` in `static/img/favicon.svg`, the navigation bar shows plain text without a mark, the footer has no brand mark, there is no Apple touch icon or dark-mode `theme-color`, and there is no Open Graph or Twitter social preview card configured in `docusaurus.config.js`. No reusable standalone logo assets exist under `static/img/`.

## Goals

1. Design a bespoke geometric Freyja logo mark (a Norse Fehu rune and falcon-wing emblem paired with a warm-amber diamond node) that matches the site's warm-paper, forest-green, and warm-amber palette and remains crisp from 16px favicon size up to 1200x630 social cards.
2. Save the complete brand asset suite under `static/img/`: `logo-mark.svg`, `logo-mark-dark.svg`, `logo-wordmark.svg`, `logo-wordmark-dark.svg`, `favicon.svg`, `apple-touch-icon.png` (180x180), `social-card.svg`, and `social-card.png` (1200x630).
3. Provide a repeatable zero-dependency Node asset export script (`scripts/build-brand-assets.mjs`) that renders `apple-touch-icon.png` and `social-card.png` deterministically from the SVG masters using the already-installed `puppeteer-core`, local Chromium/Brave binary, and bundled `@fontsource/ibm-plex-sans` and `@fontsource/ibm-plex-mono` font files.
4. Wire the new visual identity across every website brand surface in `docusaurus.config.js` and `src/css/custom.css`: favicon, Apple touch icon, light and dark `theme-color` meta tags, light and dark navbar logo mark alongside the `freyja` wordmark, light and dark footer mark, Open Graph and Twitter social preview image (`themeConfig.image` and metadata), and brand asset documentation in `README.md`.
5. Verify all brand assets, Docusaurus configuration wiring, light and dark mode rendering, mobile viewport fit (375px with zero horizontal overflow), and JavaScript-disabled rendering through unit tests (`test/brand-identity.test.mjs`), `npm run build`, and headless browser checks (`scripts/check-browser.mjs`).

## Non-goals

1. Replacing the site's validated color palette (`src/css/tokens.css`), font families, or 14 documentation diagrams in `static/img/diagrams/`.
2. Adding new runtime or development dependencies to `package.json`.
3. Swizzling Docusaurus `Logo`, `Navbar`, or `Footer` React components when built-in `docusaurus.config.js` fields and `ThemedImage` handle light and dark variants natively.
4. Creating a separate brand guidelines web page or modifying files in the sibling Rust repository.

## Constraints

- Zero new dependencies in `package.json`. Use Docusaurus's built-in `navbar.logo`, `footer.logo`, `favicon`, `headTags`, `themeConfig.image`, and `themeConfig.metadata`, plus the already-installed `puppeteer-core` and `svgo` packages.
- Every brand SVG in `static/img/` must be valid standalone SVG with `xmlns="http://www.w3.org/2000/svg"`, numeric `viewBox`, zero `<script>` tags, zero `<defs>` or `id` attributes, and must pass `svgo` parsing without error.
- Palette values must stay locked to `src/css/tokens.css`: light mode uses `#f8f6f0` (paper), `#efeee6` (paper-2), `#202722` (ink), `#59645d` (muted), `#cdd3c7` (rule), `#245b45` (accent), and `#8b571e` (amber), while dark mode uses `#151b18` (paper), `#e8ede7` (ink), `#96c9a9` (accent), and `#e6b76f` (amber).
- `static/img/apple-touch-icon.png` must be a valid PNG with dimensions 180x180, and `static/img/social-card.png` must be a valid PNG with dimensions 1200x630.
- The navbar logo and footer logo must render without broken images (`naturalWidth > 0`) in both light and dark modes, with JavaScript enabled and disabled, and must not cause horizontal overflow on 375px viewports.
- Run limits: at most 3 verify rounds, at most $0 on paid runs.

## Approach

### Pushback outcome

Replacing only `static/img/favicon.svg` and adding `navbar.logo` would take fewer files, but it would leave the footer, Apple touch icon, dark-mode browser chrome, and Open Graph link previews unbranded. Because the request asks to design a logo and visual identity, save it as assets, and apply it across all visual identity on the site, the chosen scope builds the complete brand suite and wires every Docusaurus identity slot.

### Logo geometry and visual system

The Freyja emblem combines the Norse rune Fehu (the rune tied to Freyja and the letter F), a layered falcon wing, and a provider-neutral branching architecture: one upright vertical spine on the left splitting into two ascending parallel arms with a crisp 2:1 run-to-rise angle, balanced by a warm-amber diamond node seated in the lower-right corner. The spine and both ascending arms form one continuous monolithic polygon path so there are no anti-aliasing seams at any size.

| Asset | Dimensions or viewBox | Visual treatment |
|---|---|---|
| `static/img/logo-mark.svg` | `0 0 48 48` | Unboxed Fehu-wing mark in `#245b45` with `#8b571e` amber diamond node for light surfaces |
| `static/img/logo-mark-dark.svg` | `0 0 48 48` | Unboxed Fehu-wing mark in `#96c9a9` with `#e6b76f` amber diamond node for dark surfaces |
| `static/img/logo-wordmark.svg` | `0 0 184 48` | Light-surface lockup pairing the geometric mark with `freyja` in IBM Plex Sans (`#202722`) |
| `static/img/logo-wordmark-dark.svg` | `0 0 184 48` | Dark-surface lockup pairing the dark mark with `freyja` in IBM Plex Sans (`#e8ede7`) |
| `static/img/favicon.svg` | `0 0 64 64` | Forest-green `#245b45` rounded badge (`rx="14"`) holding the mark in `#f8f6f0` with `#e6b76f` diamond |
| `static/img/apple-touch-icon.png` | `180x180` | Full-bleed `#245b45` square icon (iOS masks corners natively) with `#f8f6f0` mark and `#e6b76f` diamond |
| `static/img/social-card.svg` | `0 0 1200 630` | Warm-paper `#f8f6f0` field-manual card with subtle `#cdd3c7` frame rules, Freyja emblem and wordmark, tagline `Rust agents. Your choice of provider.`, and `cargo add freyja` mono badge |
| `static/img/social-card.png` | `1200x630` | Raster PNG rendered from `social-card.svg` with bundled IBM Plex Sans and IBM Plex Mono fonts embedded during capture |

### Website integration

`docusaurus.config.js` configures every built-in visual identity slot:

- `favicon: 'img/favicon.svg'`
- `headTags` adding `<link rel="apple-touch-icon" sizes="180x180" href="/freyja-web/img/apple-touch-icon.png">` (computed from the resolved `baseUrl` so custom domains and forks get the exact path) plus media-aware `<meta name="theme-color">` entries for light (`#245b45`) and dark (`#151b18`)
- `themeConfig.image: 'img/social-card.png'` and `themeConfig.metadata` setting `og:image:alt` and `twitter:card` (`summary_large_image`)
- `themeConfig.navbar.logo` pointing to `img/logo-mark.svg` (`src`) and `img/logo-mark-dark.svg` (`srcDark`) with `width: 28`, `height: 28`, and `alt: ''` (decorative beside the visible `freyja` navbar title so screen readers do not announce the site name twice)
- `themeConfig.footer.logo` pointing to `img/logo-mark.svg` (`src`) and `img/logo-mark-dark.svg` (`srcDark`) with `width: 28`, `height: 28`, `alt: 'Freyja'`, and `href: '/'`

`src/css/custom.css` aligns `.navbar__brand` (flex gap between mark and `freyja` title, crisp vertical alignment on desktop and mobile sidebar) and `.footer__bottom` / `.footer__logo` (left-aligned above the copyright line to match `.footer__copyright { text-align: left; }`).

`scripts/build-brand-assets.mjs` reads `static/img/social-card.svg` and the local `@fontsource/ibm-plex-sans` and `@fontsource/ibm-plex-mono` `.woff2` files, renders both `static/img/social-card.png` (1200x630) and `static/img/apple-touch-icon.png` (180x180) in headless Chromium/Brave via `puppeteer-core`, and exits non-zero if any output is missing or has wrong PNG dimensions. `package.json` exposes it as `npm run build:brand`.

`README.md` documents the brand asset files and regeneration command under the design files section.

## Alternatives considered

### Approach B: SVG-only icon swap

Replacing only `static/img/favicon.svg` and adding `logo-mark.svg` and `logo-mark-dark.svg` for `navbar.logo` avoids rasterization scripts and PNG files. Rejected because Open Graph and Twitter crawlers require raster PNG or JPEG images (ignoring SVG `og:image`), iOS home-screen icons require a PNG `apple-touch-icon`, and the footer would remain unbranded.

### Approach C: Swizzled inline SVG components and full palette overhaul

Swizzling `Navbar/Logo` and `Footer/Logo` to inline SVGs styled via CSS variables and redesigning `src/css/tokens.css` would let the mark share a single SVG file across modes. Rejected because Docusaurus's built-in `ThemedImage` already handles light and dark images cleanly with SSR and JavaScript-disabled support without custom React code, and altering `src/css/tokens.css` would risk degrading contrast across the site and all 14 existing documentation diagrams.

## Testing

1. Unit test file `test/brand-identity.test.mjs` run by `npm test`: validates every brand SVG in `static/img/` (`xmlns`, numeric `viewBox`, no `<script>`, no `<defs>`, no `id`, parses cleanly with `svgo`, contains expected palette hex tokens), validates PNG magic bytes and IHDR width/height for `apple-touch-icon.png` (180x180) and `social-card.png` (1200x630), and validates `docusaurus.config.js` brand wiring (`favicon`, `navbar.logo`, `footer.logo`, `image`, `headTags`, `metadata`).
2. Strict production build via `npm run build`, checking compiled HTML in `build/index.html` for `og:image`, `apple-touch-icon`, `theme-color`, and navbar/footer logo markup.
3. Extended headless browser check in `scripts/check-browser.mjs` run via `npm run test:browser`: verifies that the navbar logo and footer logo load cleanly (`complete && naturalWidth > 0`) and swap between light and dark asset sources across both themes, verifies `og:image` and `apple-touch-icon` links exist in the DOM, confirms zero horizontal overflow on 375px viewports, and verifies logo images still render with JavaScript disabled.

## Open questions

N/A: all design choices are settled for this `repl` run and will be presented in the pre-execution summary before any implementation begins.
