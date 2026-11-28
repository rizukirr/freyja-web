---
title: svg-diagrams
date: 2026-11-28
status: approved
---

# svg-diagrams: Design

## Problem

Freyja's documentation explains several core concepts through plain ASCII and terminal-style text blocks, including wire dialect translation, the agent tool loop, crate module layout, request and streaming pipelines, the three-layer capability model, refusal decision trees, failure asymmetry, and dialect module layout. Two other multi-stage flows, conversation storage with memory windows and SSE fragment assembly, have no visual diagram at all. Readers scanning the web documentation have to parse monospace box drawings that do not match the site's typography, do not adapt semantically to light and dark modes, and wrap poorly on narrow viewports.

## Goals

1. Replace all 12 ASCII and terminal-style diagrams across `docs/concepts.md`, `docs/building-an-agent.md`, `docs/internals/architecture.md`, `docs/internals/capability-model.md`, and `docs/internals/adding-a-dialect.md` with themed SVG diagrams stored in `static/img/diagrams/`.
2. Add 2 explanatory SVG diagrams to `docs/reference/storage.md` (conversation load, memory recall, repair pass, tool loop, and append flow) and `docs/reference/streaming.md` (vendor SSE fragment assembly into `StreamEvent` and `GenerateResponse`).
3. Render all 14 diagrams inline on the website from standard CommonMark image links (`![alt](/img/diagrams/<name>.svg)`) so they work in both light and dark modes via `src/css/tokens.css`, render identically with JavaScript disabled, and fit 375px mobile viewports with zero horizontal overflow.
4. Preserve all 14 SVG references across `npm run sync-docs` by applying deterministic transforms in `scripts/sync-docs.mjs`, without modifying the upstream `../freyja` repository.
5. Keep actual code blocks, JSONL examples, and literal error messages as copyable code blocks.
6. Verify every diagram with automated unit tests (`npm test`), a strict Docusaurus production build (`npm run build`), and headless browser checks (`npm run test:browser`) covering light mode, dark mode, mobile overflow, and JavaScript-disabled rendering.

## Non-goals

1. Modifying any file in the sibling `~/Projects/freyja` repository.
2. Adding new runtime or build npm dependencies.
3. Converting Markdown docs from `.md` to `.mdx` or changing Docusaurus's `markdown.format: 'detect'` setting.
4. Replacing literal CLI output, error string examples, Rust snippets, or JSONL samples with images.
5. Adding diagrams to the homepage (`src/pages/index.js`) or blog articles.

## Constraints

- Zero new dependencies in `package.json`. Use the already-installed `@docusaurus/plugin-svgr` included in `@docusaurus/preset-classic`.
- Every SVG file in `static/img/diagrams/` must be valid standalone SVG using CSS custom properties from `src/css/tokens.css` with explicit light-mode hex fallbacks, `IBM Plex Sans` and `IBM Plex Mono` font families, and explicit `<path>` or `<polygon>` arrowheads with no `<defs>` or `id` attributes so SVGO `cleanupIds` never causes ID collisions across multiple inline SVGs on one page.
- Inline diagram wrappers in Markdown paragraphs must use phrasing elements (`<span className="doc-diagram">`) styled as blocks so generated HTML5 has no `<figure>` nested inside `<p>` and no React hydration mismatch.
- Visual design must match Freyja's existing field-manual palette: warm paper (`--color-paper`, `--color-paper-2`, `--color-paper-3`), ink hierarchy (`--color-ink`, `--color-ink-2`, `--color-muted`), 1px rules (`--color-rule`), forest green primary accent (`--color-accent`, `--color-accent-ink`), and warm amber (`--color-amber`, `--color-caution`) reserved for refusal or failure warnings.
- Run limits: at most 3 verify rounds, at most $0 on paid runs.

## Approach

### Pushback outcome

Replacing only the 12 existing ASCII blocks would upgrade every existing graphic without inserting new anchors into prose-only reference pages. Because the request asks to change or add visual information so readers understand the documentation well, the chosen scope includes all 12 ASCII replacements plus 2 targeted diagrams for `docs/reference/storage.md` and `docs/reference/streaming.md` (14 diagrams total).

### Architecture

Each diagram lives as a standalone `.svg` file in `static/img/diagrams/<name>.svg`. Every SVG declares a clean `viewBox` (width 720 or 760) with generous padding and uses `var(--color-*, #hex)` tokens so the file displays cleanly standalone in light mode and adapts automatically when inlined into a themed page.

`src/theme/MDXComponents/Img/index.js` swizzles Docusaurus's Markdown image component. When `props.src` ends with `/img/diagrams/<name>.svg` and matches one of the 14 registered SVGR imports, it renders `<span className="doc-diagram"><Diagram role="img" aria-label={props.alt || ''} className="doc-diagram__svg" /></span>`. Any other image falls through to a normal `<img>`. Because Docusaurus compiles pages statically, the inline `<svg>` is baked into the built HTML and works with JavaScript disabled.

`src/css/custom.css` adds `.doc-diagram` container styling (block display, subtle border and paper-2 surface or clean margin rhythm, responsive scaling with `width: 100%; height: auto`) so diagrams fit both desktop reading width and 375px mobile screens without overflow.

`scripts/sync-docs.mjs` updates `adaptDocument` to map the 12 upstream ASCII code blocks to CommonMark image links (`![alt](/img/diagrams/<name>.svg)`) and insert the 2 new diagrams at stable section boundaries in `docs/reference/storage.md` and `docs/reference/streaming.md`. The same transforms are applied to the committed `docs/` snapshot.

### Diagram inventory

| File | Target doc | Concept |
|---|---|---|
| `concepts-wire-formats.svg` | `docs/concepts.md` | Neutral `GenerateRequest` translated across 4 dialects and back to `GenerateResponse` |
| `agent-tool-loop.svg` | `docs/building-an-agent.md` | 4-step turn sequence between your code and the model with local tool execution boundary |
| `architecture-crate-layout.svg` | `docs/internals/architecture.md` | Layered crate modules: public surface, dispatch core, and private internals |
| `architecture-request-flow.svg` | `docs/internals/architecture.md` | Synchronous request pipeline from `GenerateRequest` to `GenerateResponse` plus `Client::check` branch |
| `architecture-streaming-pipeline.svg` | `docs/internals/architecture.md` | Three-stage streaming pipeline: `SseBuffer`, dialect `Decoder`, and `Assembler` |
| `capability-three-layers.svg` | `docs/internals/capability-model.md` | Three layers of knowledge (Model, Endpoint, Wire format) highlighting the one layer Freyja sees |
| `capability-refusal-law.svg` | `docs/internals/capability-model.md` | Field check decision tree leading to `UnsupportedCapability` or wire send (`accepted` or `BadRequest`) |
| `capability-failure-asymmetry.svg` | `docs/internals/capability-model.md` | Side-by-side comparison of wrong refusal versus wrong send failure modes |
| `capability-neutral-vs-hatch.svg` | `docs/internals/capability-model.md` | Admission test separating portable neutral model fields from `extra_for` escape hatches |
| `capability-rack-and-engines.svg` | `docs/internals/capability-model.md` | `Client` rack dispatching to 4 self-contained dialect engines |
| `capability-build-pipeline.svg` | `docs/internals/capability-model.md` | Build, serialize-and-merge escape hatch, and network post stages with refusal and merge callouts |
| `dialect-module-layout.svg` | `docs/internals/adding-a-dialect.md` | Four-file layout of `src/dialect/<name>/` connecting neutral model to wire JSON and SSE |
| `storage-conversation-flow.svg` | `docs/reference/storage.md` | `Conversation::send` lifecycle across `Storage::load`, `Memory::recall`, repair pass, tool loop, and `Storage::append` |
| `streaming-event-assembly.svg` | `docs/reference/streaming.md` | Fragmented SSE input assembling into live deltas, complete `ToolCall` and `Reasoning`, `Done`, and `into_response()` |

## Alternatives considered

1. Duplicate light and dark `.svg` files (`<name>-light.svg` and `<name>-dark.svg`) rendered with `<img>` and toggled by CSS. Rejected because maintaining 28 SVG files doubles edit cost and loses access to the page's self-hosted web fonts (`IBM Plex Sans` and `IBM Plex Mono`) inside `<img>` sandboxes.
2. Converting documentation pages from `.md` to `.mdx` and importing React diagram components directly inside each doc. Rejected because upstream `../freyja` docs are plain Markdown synced by `scripts/sync-docs.mjs`, and `docusaurus.config.js` links `editUrl` to `.md` paths on GitHub.
3. Adding Mermaid (`@docusaurus/theme-mermaid`) as a new dependency. Rejected because it adds a large client-side runtime dependency, fails to render when JavaScript is disabled, and produces generic layout rather than matching Freyja's custom visual language.

## Testing

1. `test/diagrams.test.mjs` checks every SVG file in `static/img/diagrams/` for well-formed SVG markup, numeric `viewBox`, absence of `<defs>` and `id=` attributes, presence of CSS token custom properties with hex fallbacks, and exact alignment with the diagram registry.
2. `test/sync-docs.test.mjs` verifies that `adaptDocument` converts all 12 ASCII blocks and inserts both new diagrams cleanly, leaves error snippets untouched, and stays idempotent when run on already-adapted content.
3. `npm run build` validates all 14 Markdown image links with `onBrokenMarkdownImages: 'throw'` and compiles static HTML with SVGR inlining.
4. `scripts/check-browser.mjs` verifies all 7 documentation routes in headless Brave across light mode, dark mode (checking live CSS variable evaluation on inline `<svg>` elements), 375px mobile viewport (zero horizontal overflow), and JavaScript-disabled SSR rendering.

## Open questions

N/A: all scope, visual system, rendering, and sync questions are settled in the approach and constraints above.
