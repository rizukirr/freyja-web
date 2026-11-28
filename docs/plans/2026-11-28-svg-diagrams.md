# svg-diagrams: Implementation Plan

**Spec:** docs/specs/2026-11-28-svg-diagrams-design.md
**Goal:** Replace 12 ASCII documentation diagrams and add 2 explanatory reference diagrams with themed, responsive, no-JS-compatible SVGs preserved by `sync-docs`.
**Architecture:** Store 14 standalone SVG files in `static/img/diagrams/` using `src/css/tokens.css` variables with light-mode hex fallbacks and explicit path arrowheads with no `<defs>` or `id` attributes. Swizzle `src/theme/MDXComponents/Img/index.js` to inline registered diagrams via Docusaurus's built-in `@docusaurus/plugin-svgr` inside a block-styled `<span>`, and encode all 14 document transforms in `scripts/sync-docs.mjs`.

## Global constraints
- Zero new dependencies in `package.json`. Use the already-installed `@docusaurus/plugin-svgr` included in `@docusaurus/preset-classic`.
- Every SVG file in `static/img/diagrams/` must be valid standalone SVG using CSS custom properties from `src/css/tokens.css` with explicit light-mode hex fallbacks, `IBM Plex Sans` and `IBM Plex Mono` font families, and explicit `<path>` or `<polygon>` arrowheads with no `<defs>` or `id` attributes.
- Inline diagram wrappers in Markdown paragraphs must use phrasing elements (`<span className="doc-diagram">`) styled as blocks so generated HTML5 has no `<figure>` nested inside `<p>` and no React hydration mismatch.
- Visual design must match Freyja's existing field-manual palette: `--color-paper` (`#f8f6f0`), `--color-paper-2` (`#efeee6`), `--color-paper-3` (`#e6e9df`), `--color-ink` (`#202722`), `--color-ink-2` (`#3e4c42`), `--color-muted` (`#59645d`), `--color-rule` (`#cdd3c7`), `--color-accent` (`#245b45`), `--color-accent-ink` (`#f8f6f0`), `--color-amber` (`#8b571e`), `--color-caution` (`#f3ead3`), `--color-code` (`#e9ede4`), and `--color-code-ink` (`#243b2c`).
- Run limits: at most 3 verify rounds, at most $0 on paid runs.

### Task 1: Create guide and reference SVG diagrams → verify: `node --test test/diagrams.test.mjs` exits 0 with every created SVG validated

**Blocked by:** none

**Files:**
- Create: `static/img/diagrams/concepts-wire-formats.svg`
- Create: `static/img/diagrams/agent-tool-loop.svg`
- Create: `static/img/diagrams/storage-conversation-flow.svg`
- Create: `static/img/diagrams/streaming-event-assembly.svg`
- Create: `test/diagrams.test.mjs`

- [x] Step 1: Create `static/img/diagrams/concepts-wire-formats.svg` (`viewBox="0 0 760 290"`). Depict `GenerateRequest` (neutral model, accent border, left column) fanning out via clean orthogonal connectors with `<polygon>` arrowheads into 4 stacked dialect cards in the center (`OpenAI Responses` with subtitle `flat item list`, `Gemini` with subtitle `flat step list`, `Anthropic` with subtitle `nested blocks`, `Chat Completions` with subtitle `nested, dedicated tool role`), converging on the right into `GenerateResponse` / `StreamEvent` (neutral output, accent border) with a bottom caption noting bidirectional translation. Use CSS tokens with exact light hex fallbacks, no `<defs>`, no `id=` attributes, and legible font sizes (`13px` titles, `11px` subtitles/mono).
- [x] Step 2: Create `static/img/diagrams/agent-tool-loop.svg` (`viewBox="0 0 760 310"`). Depict a crisp sequence diagram with two vertical lifelines: left lane `Your code` (application and local tool boundary, accented pill header) and right lane `Model` (remote provider, paper-2 pill header). Show 4 numbered horizontal message arrows: (1) right arrow `question + tool declarations`, (2) left arrow `"run add(20, 22)"`, a local execution badge on the left lifeline `local execution: add(20, 22) -> 42` highlighted with `--color-accent`, (3) right arrow `"42" (tool result)`, and (4) left arrow `"20 + 22 is 42"`. Include a subtle security boundary note at bottom: `The model never runs code. Your process executes every tool.`
- [x] Step 3: Create `static/img/diagrams/storage-conversation-flow.svg` (`viewBox="0 0 760 280"`). Depict the `Conversation::send` pipeline from left to right across 5 stages: `Storage::load` (full transcript + `State` slot), `Memory::recall` (`Window::last`, `Window::tokens`, or `Summarize`), `Repair pass` (drops orphaned tool calls or results), `Agent loop` (model + tool dispatch), and `Storage::append` (new turns only, written last). Show a dashed feedback connector beneath `Memory::recall` to a `State slot` pill (`freyja.summary` cache + backend) and a bottom note: `Storage keeps every turn. Memory only shapes what reaches the model.`
- [x] Step 4: Create `static/img/diagrams/streaming-event-assembly.svg` (`viewBox="0 0 760 300"`). Depict `Client::stream` fragment assembly from left to right: left column shows fragmented vendor SSE chunks (`"The "`, `"ans"`, `{"a":`, `20}`, opaque reasoning chunks); center column shows `EventStream` separating pass-through deltas from internal buffers (tool argument assembler and reasoning block buffer); right column shows emitted neutral `StreamEvent` values (`TextDelta` / `RefusalDelta` live, complete `ToolCall`, complete `Reasoning`, terminal `Done`) feeding into `into_response() -> GenerateResponse` (matching `Client::generate`).
- [x] Step 5: Create `test/diagrams.test.mjs` validating all `.svg` files currently present in `static/img/diagrams/`:

```js
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readdir, readFile} from 'node:fs/promises'
import {join} from 'node:path'

const diagramsDir = new URL('../static/img/diagrams/', import.meta.url)

test('all diagram SVGs are well-formed, tokenized, responsive, and free of colliding IDs', async () => {
  const entries = (await readdir(diagramsDir)).filter(name => name.endsWith('.svg')).sort()
  assert.ok(entries.length >= 4, 'Expected diagram SVG files to exist.')
  for (const name of entries) {
    const content = await readFile(join(diagramsDir.pathname, name), 'utf8')
    assert.match(content, /^<svg\b[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, `${name}: missing svg root or xmlns`)
    assert.match(content, /<\/svg>\s*$/, `${name}: missing closing svg tag`)
    assert.match(content, /viewBox="0 0 \d+ \d+"/, `${name}: must declare numeric viewBox`)
    assert.doesNotMatch(content, /<defs\b/, `${name}: must not use <defs> to avoid SVGO ID collisions`)
    assert.doesNotMatch(content, /\bid="/, `${name}: must not use id attributes to avoid inline SVG collisions`)
    assert.doesNotMatch(content, /<script\b/i, `${name}: must not contain script elements`)
    assert.match(content, /var\(--color-/, `${name}: must use site CSS color tokens`)
    assert.match(content, /var\(--color-[a-z0-9-]+,\s*#[0-9a-fA-F]{6}\)/, `${name}: color tokens must include hex fallbacks`)
  }
})
```

- [x] Step 6: Run `node --test test/diagrams.test.mjs`
- [x] Step 7: Commit the 4 SVGs and `test/diagrams.test.mjs` with message `docs: add guide and reference SVG diagrams`

### Task 2: Create architecture and dialect SVG diagrams → verify: `node -e` check of every created architecture and dialect SVG for valid SVG root, `viewBox`, token fallbacks, and no `<defs>` or `id=` exits 0

**Blocked by:** none

**Files:**
- Create: `static/img/diagrams/architecture-crate-layout.svg`
- Create: `static/img/diagrams/architecture-request-flow.svg`
- Create: `static/img/diagrams/architecture-streaming-pipeline.svg`
- Create: `static/img/diagrams/dialect-module-layout.svg`

- [x] Step 1: Create `static/img/diagrams/architecture-crate-layout.svg` (`viewBox="0 0 760 360"`). Depict the `src/` crate layout as three horizontal architectural bands with file paths in monospace and clear role captions. Band 1 (Public API surface) contains `lib.rs` (flat re-exports), `model/` (neutral requests, responses, messages, tools), `endpoint/` (`EndpointConfig`, `Auth`, `presets.rs`), and `error.rs` (`Error`, `TransportError`). Band 2 (Dispatch core) contains `client.rs` (`Client`: conversion, transport, and dispatch). Band 3 (Crate-private internals) contains `dialect/` (`mod.rs`, `refusal.rs`, `openai_responses/`, `openai_chat/`, `gemini/`, `anthropic/`), `stream/` (SSE framing, decoding, assembly), and `transport/` (shared HTTP request and status handling). Connect Band 1 -> Band 2 -> Band 3 with downward `<polygon>` arrows.
- [x] Step 2: Create `static/img/diagrams/architecture-request-flow.svg` (`viewBox="0 0 760 220"`). Depict the 6-stage request pipeline cleanly in two aligned rows or one horizontal flow with clear labels: `GenerateRequest` -> `EndpointConfig` (selects `Dialect`) -> `WireDialect::build` (format check + wire JSON) -> `transport::post` (HTTP + status classification) -> `WireDialect::parse` (normalize response) -> `GenerateResponse`. Add a dashed callout beneath `WireDialect::build` noting `Client::check stops here (no network call)`.
- [x] Step 3: Create `static/img/diagrams/architecture-streaming-pipeline.svg` (`viewBox="0 0 760 230"`). Depict the 4-stage streaming pipeline horizontally: `response bytes` (raw UTF-8 chunks) -> `stream::SseBuffer` (complete frames, dialect-independent) -> `dialect::<name>::Decoder` (`RawDelta` values, dialect-specific) -> `stream::Assembler` (neutral `StreamEvent` + `GenerateResponse`). Visually differentiate the shared dialect-independent stages (`--color-paper-2`) from the dialect-specific decoder (`--color-accent` border).
- [x] Step 4: Create `static/img/diagrams/dialect-module-layout.svg` (`viewBox="0 0 760 270"`). Depict `src/dialect/<name>/` containing 4 module cards: `mod.rs` (`WireDialect` impl and stream `Decoder`), `request.rs` (request wire types and conversion), `response.rs` (response wire types and normalization), and `stream.rs` (SSE frame decoding). Connect the module group on the left to `src/model/` (neutral types) and on the right to vendor wire JSON and SSE frames.
- [x] Step 5: Run `node -e "import('node:fs').then(fs => { for (const f of ['architecture-crate-layout.svg','architecture-request-flow.svg','architecture-streaming-pipeline.svg','dialect-module-layout.svg']) { const s = fs.readFileSync('static/img/diagrams/' + f, 'utf8'); if (!/^<svg\b[^>]*xmlns=\"http:\/\/www\.w3\.org\/2000\/svg\"/.test(s) || !/<\/svg>\s*$/.test(s) || !/viewBox=\"0 0 \d+ \d+\"/.test(s) || /<defs\b|\bid=/.test(s) || !/var\(--color-[a-z0-9-]+,\s*#[0-9a-fA-F]{6}\)/.test(s)) throw new Error('Invalid ' + f); } })"`
- [x] Step 6: Commit the 4 SVGs with message `docs: add architecture and dialect SVG diagrams`

### Task 3: Create capability model SVG diagrams → verify: `node -e` check of every created capability model SVG for valid SVG root, `viewBox`, token fallbacks, and no `<defs>` or `id=` exits 0

**Blocked by:** none

**Files:**
- Create: `static/img/diagrams/capability-three-layers.svg`
- Create: `static/img/diagrams/capability-refusal-law.svg`
- Create: `static/img/diagrams/capability-failure-asymmetry.svg`
- Create: `static/img/diagrams/capability-neutral-vs-hatch.svg`
- Create: `static/img/diagrams/capability-rack-and-engines.svg`
- Create: `static/img/diagrams/capability-build-pipeline.svg`

- [x] Step 1: Create `static/img/diagrams/capability-three-layers.svg` (`viewBox="0 0 760 280"`). Depict the 3 stacked knowledge layers: Top layer `MODEL` (muted surface, `"will gpt-5.6 accept reasoning effort 'max'?"`, `changes weekly · nobody knows in advance`), Middle layer `ENDPOINT` (paper-2 surface, `"does this deployment allow labels?"`, `changes monthly · operator tells Freyja via EndpointConfig`), Bottom layer `WIRE FORMAT` (highlighted with `--color-accent` border and pill badge `Only layer Freyja can see`, `"is there a field for this at all?"`, `changes yearly · provable by construction`).
- [x] Step 2: Create `static/img/diagrams/capability-refusal-law.svg` (`viewBox="0 0 760 320"`). Depict the decision flow: top box `Field set on GenerateRequest` -> arrow down to decision box `Does this dialect have a wire location for it?` -> left branch (`no`) to amber/caution card `UnsupportedCapability` (`the only legitimate refusal, provable once`) and right branch (`yes`) to accent card `Translate and send` -> splits down to `Accepted` (paper-3/accent) and `BadRequest` (`vendor's answer, in the vendor's words`, paper-2).
- [x] Step 3: Create `static/img/diagrams/capability-failure-asymmetry.svg` (`viewBox="0 0 760 250"`). Depict two balanced comparison cards side by side. Left card `A wrong refusal` has an amber/caution accent header and 4 clear rows (`Silent`, `Permanent`, `No signal to the caller`, `Costs a capability`). Right card `A wrong send` has a forest green accent header and 4 clear rows (`Loud`, `Stops the day the vendor changes`, `BadRequest with the vendor's text`, `Costs one round trip`).
- [x] Step 4: Create `static/img/diagrams/capability-neutral-vs-hatch.svg` (`viewBox="0 0 760 280"`). Depict the feature admission decision flow: top pill `A vendor feature` -> decision card `Do 2+ dialects have a wire location for it, and does it name an intent rather than a field?` -> left branch (`yes`) to accent-highlighted card `The neutral model` (`11 fields, genuinely portable`, `one name per capability`) and right branch (`no`) to paper-2 card `extra_for(dialect, ...)` (`reachable, scoped, and unportable on purpose`).
- [x] Step 5: Create `static/img/diagrams/capability-rack-and-engines.svg` (`viewBox="0 0 760 280"`). Depict `GenerateRequest` entering from the left into a wide central rack `Client (the rack)` (`picks a dialect, posts, classifies the failure`), with 4 downward arrows into 4 equal dialect engine cards (`Responses`, `Chat`, `Gemini`, `Anthropic`), framed by a bottom bracket caption: `Each dialect engine owns its own conversion, both ways. The rack never translates.`
- [x] Step 6: Create `static/img/diagrams/capability-build-pipeline.svg` (`viewBox="0 0 760 310"`). Depict the 4-stage vertical request build pipeline on the left paired with right-hand phase boxes and callout tags: `GenerateRequest` -> `Provider::build` -> `types::Request::build (per dialect)` with amber callout badge `Refusals fire here and nowhere else` -> `to_value` -> `serialize, then merge config.extra_body + request.extra` with accent callout badge `Escape hatches merge here` -> `Client::post` -> `The network`.
- [x] Step 7: Run `node -e "import('node:fs').then(fs => { for (const f of ['capability-three-layers.svg','capability-refusal-law.svg','capability-failure-asymmetry.svg','capability-neutral-vs-hatch.svg','capability-rack-and-engines.svg','capability-build-pipeline.svg']) { const s = fs.readFileSync('static/img/diagrams/' + f, 'utf8'); if (!/^<svg\b[^>]*xmlns=\"http:\/\/www\.w3\.org\/2000\/svg\"/.test(s) || !/<\/svg>\s*$/.test(s) || !/viewBox=\"0 0 \d+ \d+\"/.test(s) || /<defs\b|\bid=/.test(s) || !/var\(--color-[a-z0-9-]+,\s*#[0-9a-fA-F]{6}\)/.test(s)) throw new Error('Invalid ' + f); } })"`
- [x] Step 8: Commit the 6 SVGs with message `docs: add capability model SVG diagrams`

### Task 3b: Fix malformed XML comment in capability-three-layers.svg and add SVGO parse guard → verify: `node --test test/diagrams.test.mjs` exits 0

**Blocked by:** Task 3

**Files:**
- Modify: `static/img/diagrams/capability-three-layers.svg:18-20`
- Modify: `test/diagrams.test.mjs`

- [x] Step 1: Update `test/diagrams.test.mjs` to parse every `.svg` in `static/img/diagrams/` with `svgo` (`optimize(content, {path: name})`) and reject any XML comment containing `--` (`<!--` followed by `--` before `-->`). This guard test fails before Step 2 on `capability-three-layers.svg:19`.
- [x] Step 2: Edit `static/img/diagrams/capability-three-layers.svg:19` to replace `<!-- Layer 3: WIRE FORMAT (highlighted with --color-accent) -->` with `<!-- Layer 3: WIRE FORMAT (highlighted with accent color) -->`.
- [x] Step 3: Run `node --test test/diagrams.test.mjs`
- [x] Step 4: Commit `static/img/diagrams/capability-three-layers.svg` and `test/diagrams.test.mjs` with message `fix: remove double hyphen in SVG comment and guard with SVGO parse`

### Task 4: Wire inline themed SVG renderer and styles → verify: `npm test` and `npm run build` both exit 0

**Blocked by:** Task 1, Task 2, Task 3, Task 3b

**Files:**
- Create: `src/theme/MDXComponents/Img/index.js`
- Modify: `src/css/custom.css:140-144`
- Modify: `test/diagrams.test.mjs`

- [x] Step 1: Create `src/theme/MDXComponents/Img/index.js` importing all 14 SVGs from `@site/static/img/diagrams/*.svg` via Docusaurus's built-in SVGR plugin and rendering matched diagram paths inline inside `<span className="doc-diagram">`:

```jsx
import React from 'react'
import ConceptsWireFormats from '@site/static/img/diagrams/concepts-wire-formats.svg'
import AgentToolLoop from '@site/static/img/diagrams/agent-tool-loop.svg'
import ArchitectureCrateLayout from '@site/static/img/diagrams/architecture-crate-layout.svg'
import ArchitectureRequestFlow from '@site/static/img/diagrams/architecture-request-flow.svg'
import ArchitectureStreamingPipeline from '@site/static/img/diagrams/architecture-streaming-pipeline.svg'
import CapabilityThreeLayers from '@site/static/img/diagrams/capability-three-layers.svg'
import CapabilityRefusalLaw from '@site/static/img/diagrams/capability-refusal-law.svg'
import CapabilityFailureAsymmetry from '@site/static/img/diagrams/capability-failure-asymmetry.svg'
import CapabilityNeutralVsHatch from '@site/static/img/diagrams/capability-neutral-vs-hatch.svg'
import CapabilityRackAndEngines from '@site/static/img/diagrams/capability-rack-and-engines.svg'
import CapabilityBuildPipeline from '@site/static/img/diagrams/capability-build-pipeline.svg'
import DialectModuleLayout from '@site/static/img/diagrams/dialect-module-layout.svg'
import StorageConversationFlow from '@site/static/img/diagrams/storage-conversation-flow.svg'
import StreamingEventAssembly from '@site/static/img/diagrams/streaming-event-assembly.svg'

const DIAGRAMS = {
  'concepts-wire-formats': ConceptsWireFormats,
  'agent-tool-loop': AgentToolLoop,
  'architecture-crate-layout': ArchitectureCrateLayout,
  'architecture-request-flow': ArchitectureRequestFlow,
  'architecture-streaming-pipeline': ArchitectureStreamingPipeline,
  'capability-three-layers': CapabilityThreeLayers,
  'capability-refusal-law': CapabilityRefusalLaw,
  'capability-failure-asymmetry': CapabilityFailureAsymmetry,
  'capability-neutral-vs-hatch': CapabilityNeutralVsHatch,
  'capability-rack-and-engines': CapabilityRackAndEngines,
  'capability-build-pipeline': CapabilityBuildPipeline,
  'dialect-module-layout': DialectModuleLayout,
  'storage-conversation-flow': StorageConversationFlow,
  'streaming-event-assembly': StreamingEventAssembly
}

export default function MDXImg(props) {
  const match = typeof props.src === 'string' && props.src.match(/\/img\/diagrams\/([a-z0-9-]+)\.svg$/)
  const Diagram = match ? DIAGRAMS[match[1]] : null
  if (Diagram) {
    return (
      <span className="doc-diagram" data-diagram={match[1]}>
        <Diagram role="img" aria-label={props.alt || match[1]} className="doc-diagram__svg" />
      </span>
    )
  }
  return <img decoding="async" loading="lazy" {...props} />
}
```

- [x] Step 2: Append responsive diagram container rules to `src/css/custom.css`:

```css
.doc-diagram {
  display: block;
  margin-block: var(--space-lg);
  padding: var(--space-md);
  background: var(--color-paper-2);
  border: 1px solid var(--color-rule);
  border-radius: var(--radius-md);
}
.doc-diagram__svg {
  display: block;
  width: 100%;
  max-width: 760px;
  height: auto;
  margin-inline: auto;
}
.markdown > p:has(> .doc-diagram) {
  max-width: 100%;
}
@media (max-width: 760px) {
  .doc-diagram {
    padding: var(--space-xs);
  }
}
```

- [x] Step 3: Update `test/diagrams.test.mjs` so it also verifies that every file in `static/img/diagrams/` is registered in `src/theme/MDXComponents/Img/index.js` and every registered name has a matching `.svg` file (exact bidirectional set equality, at least 14 files).
- [x] Step 4: Run `npm test && npm run build`
- [x] Step 5: Commit `src/theme/MDXComponents/Img/index.js`, `src/css/custom.css`, and `test/diagrams.test.mjs` with message `feat: inline themed documentation SVG diagrams via MDXImg`

### Task 5: Wire sync-docs diagram transforms and update documentation pages → verify: `npm test` and `npm run build` both exit 0 and every documentation page resolves all diagram links

**Blocked by:** Task 4

**Files:**
- Modify: `scripts/sync-docs.mjs:8-26`
- Modify: `test/sync-docs.test.mjs:1-43`
- Modify: `docs/concepts.md:9-14`
- Modify: `docs/building-an-agent.md:9-14`
- Modify: `docs/internals/architecture.md:5-91`
- Modify: `docs/internals/capability-model.md:17-172`
- Modify: `docs/internals/adding-a-dialect.md:33-39`
- Modify: `docs/reference/storage.md:40-46`
- Modify: `docs/reference/streaming.md:79-87`

- [x] Step 1: Update `scripts/sync-docs.mjs` by adding a clean `DIAGRAM_REPLACEMENTS` table (12 exact ASCII code block replacements keyed by `sourcePath`) and `DIAGRAM_INSERTIONS` table (2 idempotent section-anchored insertions for `docs/reference/storage.md` and `docs/reference/streaming.md`) applied inside `adaptDocument(content, sourcePath, version)`. Ensure insertion checks `!result.includes(imageMarkdown)` so running `adaptDocument` twice is idempotent.
- [x] Step 2: Apply `adaptDocument` (or equivalent exact edits) to the 7 committed docs (`docs/concepts.md`, `docs/building-an-agent.md`, `docs/internals/architecture.md`, `docs/internals/capability-model.md`, `docs/internals/adding-a-dialect.md`, `docs/reference/storage.md`, `docs/reference/streaming.md`) so every ASCII diagram is replaced with its `![alt](/img/diagrams/<name>.svg)` link and both reference pages include their new diagram. Verify literal error text, Rust code, and JSONL snippets remain untouched.
- [x] Step 3: Add unit tests to `test/sync-docs.test.mjs` verifying that every ASCII diagram pattern transforms into its expected `/img/diagrams/<name>.svg` link, `docs/reference/storage.md` and `docs/reference/streaming.md` receive their diagrams cleanly and idempotently, literal error output code blocks are not altered, and running `adaptDocument` against the 7 committed docs is a no-op.
- [x] Step 4: Run `npm test && npm run build`
- [x] Step 5: Commit `scripts/sync-docs.mjs`, `test/sync-docs.test.mjs`, and the 7 updated `docs/` files with message `docs: embed SVG diagrams across guide, reference, and internals`

### Task 5b: Preserve diagram image URLs in beforeDefaultRemarkPlugins so MDXImg inlines SVGs → verify: `npm test` and `npm run build` exit 0 and built docs HTML contains inline doc-diagram SVGs

**Blocked by:** Task 5

**Files:**
- Modify: `docusaurus.config.js:1-42`
- Modify: `test/diagrams.test.mjs`

- [ ] Step 1: Add a `preserveDiagramUrls` remark plugin in `docusaurus.config.js` and register it under `presets[0][1].docs.beforeDefaultRemarkPlugins`. The plugin walks mdast `image` nodes whose `url` matches `/^\/img\/diagrams\/[a-z0-9-]+\.svg$/`, checks `existsSync(resolve(siteDir, 'static', node.url.slice(1)))` (using `dirname(fileURLToPath(import.meta.url))` as `siteDir`), and rewrites existing diagram URLs to `pathname://${node.url}` so Docusaurus's `transformImage` strips `pathname://` without passing the SVG through `url-loader` while missing diagram URLs still trigger `onBrokenMarkdownImages: 'throw'`.
- [ ] Step 2: Add a guard unit test in `test/diagrams.test.mjs` importing `docusaurus.config.js`, locating `beforeDefaultRemarkPlugins` on the classic docs preset, and verifying that an existing `/img/diagrams/concepts-wire-formats.svg` image node is rewritten to `pathname:///img/diagrams/concepts-wire-formats.svg` while a missing `/img/diagrams/does-not-exist.svg` node is left unchanged.
- [ ] Step 3: Run `npm test && npm run build` and verify `build/docs/concepts/index.html` contains `data-diagram` and does not contain `data:image/svg+xml`.
- [ ] Step 4: Commit `docusaurus.config.js` and `test/diagrams.test.mjs` with message `fix: preserve diagram SVG URLs before transformImage so MDXImg inlines them`

### Task 6: Add headless browser checks for diagrams across themes, mobile, and no-JS → verify: `npm run build` and headless browser suite exit 0

**Blocked by:** Task 5, Task 5b

**Files:**
- Modify: `scripts/check-browser.mjs:48-105`

- [ ] Step 1: Extend `scripts/check-browser.mjs` to visit all 7 diagrammed doc routes (`docs/concepts/`, `docs/building-an-agent/`, `docs/internals/architecture/`, `docs/internals/capability-model/`, `docs/internals/adding-a-dialect/`, `docs/reference/storage/`, `docs/reference/streaming/`). Check that every expected `.doc-diagram svg` renders with non-zero bounding box (`width > 100`, `height > 80`) and non-empty `aria-label`, that no duplicate `id` attributes exist inside `.doc-diagram svg` on multi-diagram pages, that light mode and dark mode resolve distinct computed fill/stroke colors from `src/css/tokens.css` on rendered diagram SVGs, that a 375px mobile viewport has zero horizontal overflow (`scrollWidth <= innerWidth + 1`) on all 7 diagrammed pages, and that JavaScript-disabled SSR rendering includes inline `<svg>` inside `.doc-diagram` on `docs/concepts/` and `docs/internals/capability-model/`.
- [ ] Step 2: Run `npm run build`, serve `build/` locally on port 4173, and run `CHROME_PATH=/usr/bin/brave npm run test:browser` (stopping the server cleanly afterward).
- [ ] Step 3: Commit `scripts/check-browser.mjs` with message `test: verify documentation SVG diagrams across themes, mobile, and no-JS`
