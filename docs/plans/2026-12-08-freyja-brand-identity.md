# freyja-brand-identity: Implementation Plan

**Spec:** docs/specs/2026-12-08-freyja-brand-identity-design.md
**Goal:** Build a five-board Freyja brand identity document and eight reusable native vector logo components in FigCraft via MCP, save `brand/freyja.figcraft`, export all eight standalone SVGs to `brand/svg/`, and verify them with an automated Node test.
**Architecture:** A small Node stdlib script (`scripts/extract-plex-ttf.mjs`) converts the five bundled `@fontsource` IBM Plex WOFF files into temporary TTFs for FigCraft `text.loadFont`. Five sequential tasks build the `freyja` FigCraft document (paint styles and `00 / Logo components`, `01 / Logo and construction`, `02 / Color system`, `03 / Typography and applications` plus `04 / Social Card 1200x630`), save `brand/freyja.figcraft` after each board, and then export all eight vector logo SVGs to `brand/svg/` with validation in `test/figcraft-brand-kit.test.mjs`.

## Global constraints

- All FigCraft reads, edits, exports, and saves go through the FigCraft MCP server attached to `127.0.0.1:7979`.
- Never edit or close the open `libterm` FigCraft document. Always pass `document: "freyja"` (or the returned document id of `freyja`) on FigCraft MCP calls.
- Never modify `static/img/*`, `docusaurus.config.js`, or `test/brand-identity.test.mjs`.
- Every emblem vector preserves the exact 5-path geometry from `static/img/logo-mark-dark.svg` on its 480x480 coordinate space: Center Crest `M240 24L289 160L240 456L191 160Z`, Left Wing `M32 108L174 209L187 262L88 187L124 266L165 292Q208 374 238 454Q164 364 84 268Z`, Right Wing `M448 108L306 209L293 262L392 187L356 266L315 292Q272 374 242 454Q316 364 396 268Z`, Left Feather `M133 231L171 257L143 257Z`, Right Feather `M347 231L309 257L337 257Z`. When scaling the emblem to a target box of side `S` with inset fraction `m` (for example `m = 0.1` for `translate(48 48) scale(0.8)` on 480x480, or `m = 0` for a bare mark), scale every coordinate `(x, y)` by `k = S * (1 - 2 * m) / 480` and add `o = S * m`, and convert each quadratic segment `P0 Q C P2` to its exact cubic `C (P0 + 2/3*(C - P0)) (P2 + 2/3*(C - P2)) P2` before passing `path` to `create_node` (with `x: 0, y: 0` and no `width` or `height` override so each path keeps its exact relative position inside the parent frame).
- Every hex color matches `src/css/tokens.css` verbatim.
- No new npm dependencies.
- Run limits: at most 3 verify rounds, at most $0 on paid runs.

### Task 1: Font extractor, Freyja document setup, paint styles, and Board 00 logo components → verify: `node scripts/extract-plex-ttf.mjs --check && test -s brand/freyja.figcraft` exits 0

**Blocked by:** none

**Files:**
- Create: `scripts/extract-plex-ttf.mjs`
- Create: `brand/freyja.figcraft`

- [x] Step 1: Create `scripts/extract-plex-ttf.mjs` to decompress the 5 bundled `@fontsource` IBM Plex WOFF 1.0 files into temporary `.ttf` files using Node stdlib `node:zlib`:

```js
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {dirname, join, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {inflateSync} from 'node:zlib'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

export const PLEX_WOFF_FILES = [
  {key: 'sans-400', rel: 'node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff', out: 'ibm-plex-sans-400.ttf'},
  {key: 'sans-500', rel: 'node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-500-normal.woff', out: 'ibm-plex-sans-500.ttf'},
  {key: 'sans-600', rel: 'node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff', out: 'ibm-plex-sans-600.ttf'},
  {key: 'mono-400', rel: 'node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff', out: 'ibm-plex-mono-400.ttf'},
  {key: 'mono-500', rel: 'node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff', out: 'ibm-plex-mono-500.ttf'}
]

export function woffToTtfBuffer(woffBuffer) {
  if (woffBuffer.subarray(0, 4).toString('ascii') !== 'wOFF') {
    throw new Error('Expected WOFF 1.0 signature')
  }
  const flavor = woffBuffer.readUInt32BE(4)
  const numTables = woffBuffer.readUInt16BE(12)
  const tables = []
  for (let i = 0; i < numTables; i++) {
    const off = 44 + i * 20
    const tag = woffBuffer.subarray(off, off + 4)
    const offset = woffBuffer.readUInt32BE(off + 4)
    const compLen = woffBuffer.readUInt32BE(off + 8)
    const origLen = woffBuffer.readUInt32BE(off + 12)
    const checksum = woffBuffer.readUInt32BE(off + 16)
    const raw = woffBuffer.subarray(offset, offset + compLen)
    const data = compLen < origLen ? inflateSync(raw) : raw
    if (data.length !== origLen) {
      throw new Error(`Decompressed table length mismatch for ${tag.toString('ascii')}`)
    }
    tables.push({tag, checksum, data})
  }
  const headerSize = 12 + numTables * 16
  const maxPow2 = 1 << Math.floor(Math.log2(numTables))
  const searchRange = maxPow2 * 16
  const entrySelector = Math.floor(Math.log2(numTables))
  const rangeShift = numTables * 16 - searchRange
  const hdr = Buffer.alloc(headerSize)
  hdr.writeUInt32BE(flavor, 0)
  hdr.writeUInt16BE(numTables, 4)
  hdr.writeUInt16BE(searchRange, 6)
  hdr.writeUInt16BE(entrySelector, 8)
  hdr.writeUInt16BE(rangeShift, 10)
  let dataOffset = headerSize
  const chunks = []
  tables.forEach((table, index) => {
    const rec = 12 + index * 16
    table.tag.copy(hdr, rec)
    hdr.writeUInt32BE(table.checksum, rec + 4)
    hdr.writeUInt32BE(dataOffset, rec + 8)
    hdr.writeUInt32BE(table.data.length, rec + 12)
    const pad = (4 - (table.data.length % 4)) % 4
    chunks.push(table.data)
    if (pad) chunks.push(Buffer.alloc(pad))
    dataOffset += table.data.length + pad
  })
  return Buffer.concat([hdr, ...chunks])
}

export function extractPlexTtfs(outDir = join(tmpdir(), 'freyja-plex-ttf')) {
  mkdirSync(outDir, {recursive: true})
  const results = []
  for (const entry of PLEX_WOFF_FILES) {
    const woff = readFileSync(resolve(root, entry.rel))
    const ttf = woffToTtfBuffer(woff)
    const flavorHex = ttf.subarray(0, 4).toString('hex')
    const numTables = ttf.readUInt16BE(4)
    if (flavorHex !== '00010000' || numTables < 10) {
      throw new Error(`${entry.out}: invalid TrueType output`)
    }
    const path = join(outDir, entry.out)
    writeFileSync(path, ttf)
    results.push({key: entry.key, path, bytes: ttf.length, tables: numTables})
  }
  return results
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const checkOnly = process.argv.includes('--check')
  const outDir = join(tmpdir(), 'freyja-plex-ttf')
  const files = extractPlexTtfs(outDir)
  for (const file of files) {
    console.log(`${file.key}: ${file.path} (${file.bytes} bytes, ${file.tables} tables)`)
  }
  if (checkOnly && files.length !== PLEX_WOFF_FILES.length) {
    process.exit(1)
  }
}
```

- [x] Step 2: Run `node scripts/extract-plex-ttf.mjs` and note the 5 generated `.ttf` file paths under `/tmp/freyja-plex-ttf/`.
- [x] Step 3: Using FigCraft MCP `run_command`, check `doc.list` to verify `freyja` is not already open. Create a new design document with `file.new` (`params: {name: "freyja"}`), rename its page to `Brand Identity` (`page.rename`), and set page background to `#12161b` (`page.setBackground`).
- [x] Step 4: Load all 5 TTF files from Step 2 into FigCraft via `text.loadFont` (`params: {path: "/tmp/freyja-plex-ttf/..."}`) and observe the exact `families` strings returned by FigCraft so every subsequent text node uses exact registered family names (for example `IBM Plex Sans`, `IBM Plex Sans Medium`, `IBM Plex Sans SemiBold`, `IBM Plex Mono`, `IBM Plex Mono Medium` or `IBM Plex Sans` + `fontWeight`).
- [x] Step 5: Create 20 named paint styles on `freyja` via `style.create` (`type: "paint"`) from `src/css/tokens.css`:
  - `Dark/Paper` (`#1b2026`), `Dark/Paper 2` (`#22272e`), `Dark/Paper 3` (`#2c333d`), `Dark/Rule` (`#3c4654`)
  - `Light/Paper` (`#f6f7f9`), `Light/Paper 2` (`#eceff3`), `Light/Paper 3` (`#e1e6ec`), `Light/Rule` (`#cfd6df`)
  - `Accent/Gold` (`#f2aa40`), `Accent/Gold Hover` (`#f7be66`), `Accent/Gold Light` (`#9a5804`), `Accent/Gold Light Hover` (`#7c4602`), `Semantic/Amber Dark` (`#f0946d`), `Semantic/Amber Light` (`#9c3f1c`)
  - `Ink/Dark Primary` (`#eef1f5`), `Ink/Dark Secondary` (`#c6ced8`), `Ink/Dark Muted` (`#9aa5b3`), `Ink/Light Primary` (`#1e242b`), `Syntax/String` (`#8fd4a4`), `Syntax/Function` (`#8ec2f0`)
- [x] Step 6: Build Board `00 / Logo components` as a top-level frame (`x: 0, y: 0, width: 1440, height: 220`, fill `#1b2026`, stroke `#3c4654` 1px, vertical layout, padding `[24, 64, 32, 64]`, gap `20`):
  - Header Bar (`00 | Logo components` on left, `Reusable master symbols in the Assets panel` on right in `#9aa5b3` mono 12px).
  - Components Row (horizontal auto-layout, gap `28`, crossAlign `center`) holding 8 `COMPONENT` masters built from the exact 5 native `VECTOR` paths (`Center Crest`, `Left Wing`, `Right Wing`, `Left Feather`, `Right Feather`) using the cubic-converted coordinate scaling rule in Global constraints:
    1. `Logo/Mark/Primary` (64x64, fill `#22272e`, `cornerRadius: 13`, stroke `#3c4654` 1px inside, 5 `#f2aa40` paths with `m = 0.1`)
    2. `Logo/Mark/Dark` (64x64, transparent fill, 5 `#f2aa40` paths with `m = 0`)
    3. `Logo/Mark/Inverse` (64x64, fill `#f2aa40`, `cornerRadius: 13`, 5 `#1b2026` paths with `m = 0.1`)
    4. `Logo/Mark/Light` (64x64, fill `#f6f7f9`, `cornerRadius: 13`, stroke `#cfd6df` 1px inside, 5 `#9a5804` paths with `m = 0.1`)
    5. `Logo/Mark/Mono` (64x64, fill `#2c333d`, `cornerRadius: 13`, stroke `#3c4654` 1px inside, 5 `#eef1f5` paths with `m = 0.1`)
    6. `Logo/Lockup/Primary` (horizontal 204x48, transparent fill: 44x44 bare `#f2aa40` mark + `freyja` text 36px SemiBold `-1.8px` tracking in `#eef1f5`)
    7. `Logo/Lockup/Light` (horizontal 204x48, transparent fill: 44x44 `#22272e` rounded-9px badge with `m = 0.1` `#f2aa40` mark + `freyja` text 36px SemiBold `-1.8px` tracking in `#1e242b`)
    8. `Logo/Lockup/Stacked` (vertical 108x108, transparent fill, center-aligned: 56x56 `#22272e` rounded-11px badge with `m = 0.1` `#f2aa40` mark + `freyja` text 24px SemiBold `-1.0px` tracking in `#eef1f5`)
- [x] Step 7: Attach an SVG export setting (`export.add` with `{format: "svg"}`) to every one of the 8 `COMPONENT` nodes. Take a `screenshot` of Board `00 / Logo components` and check `file.fontReport` to confirm crisp emblem curves and zero missing fonts.
- [x] Step 8: Save the `freyja` document to `<worktree>/brand/freyja.figcraft` via FigCraft MCP `file.saveAs`, run `node scripts/extract-plex-ttf.mjs --check && test -s brand/freyja.figcraft`, and commit `scripts/extract-plex-ttf.mjs` and `brand/freyja.figcraft`.

### Task 2: Board 01 Logo and construction → verify: `test -s brand/freyja.figcraft` exits 0

**Blocked by:** Task 1

**Files:**
- Modify: `brand/freyja.figcraft`

- [x] Step 1: Ensure the `freyja` document is active in FigCraft (and fonts are loaded if needed via `file.fontReport`). Build Board `01 / Logo and construction` at `x: 0, y: 284, width: 1440, height: 1040`, fill `#1b2026`, stroke `#3c4654` 1px, clip `true`:
  - Header Bar (`01 | Logo and construction`, right meta `Freyja brand identity | Nordic slate and burnished amber`).
  - Top row (two side-by-side panels at `y: 84`, height `380`, fill `#22272e`, stroke `#3c4654` 1px, `cornerRadius: 8`):
    - Hero Lockup Panel (`x: 64, width: 780`): eyebrow `PRIMARY HORIZONTAL LOCKUP` (left) and `5-path emblem + IBM Plex Sans SemiBold` (right), centered hero lockup (96x96 bare `#f2aa40` emblem + `freyja` at 72px SemiBold `#eef1f5`), tagline `One agent, Any Model` (20px `#c6ced8`), and bottom spec strip (`480u viewBox`, `5 geometric vector paths`, `Slate #1b2026 / Amber #f2aa40`).
    - Construction Panel (`x: 868, width: 508`): eyebrow `CONSTRUCTION & CLEARSPACE (480u GRID)` and badge `1:1 crest`, clearspace dashed box (`stroke: #f2aa40`, `dashes: [4, 4]`, opacity `0.55`), vertical center symmetry axis (`x` midpoint) and horizontal construction guides (`#3c4654` 1px), 192x192 `#f2aa40` Freyja emblem centered inside, `1x` clearspace label (`48u = 10% inset`), and bottom anatomy labels (`crest: M240 24..456`, `wings: quadratic sweeps`, `feathers: twin inner notches`).
  - Middle row (`LOCKUP COLORWAYS` heading at `y: 492`, 4 equal cards at `y: 520`, height `200`, width `312`, gap `24`, `cornerRadius: 8`):
    1. `01 PRIMARY DARK` (`#1b2026` fill, `#3c4654` border, `#f2aa40` bare mark + `#eef1f5` `freyja`)
    2. `02 AMBER INVERSE` (`#f2aa40` fill, `#1b2026` bare mark + `#1b2026` `freyja`)
    3. `03 LIGHT SURFACE` (`#f6f7f9` fill, `#cfd6df` border, `#22272e` badge mark + `#1e242b` `freyja`)
    4. `04 MONOCHROME` (`#22272e` fill, `#3c4654` border, `#eef1f5` bare mark + `#eef1f5` `freyja`)
  - Bottom row (`SCALE, STACKED AND NAVBAR LOCKUPS` heading at `y: 748`, 3 cards at `y: 776`, height `208`, fill `#22272e`, stroke `#3c4654` 1px, `cornerRadius: 8`):
    - Favicon & Icon Scaling (`x: 64, width: 640`): Freyja rounded-badge marks at `64px`, `48px`, `32px`, `24px`, and `16px` aligned on a shared baseline with mono size captions underneath.
    - Stacked Lockup (`x: 728, width: 312`): centered `Logo/Lockup/Stacked` instance (or vertical badge + `freyja`).
    - Navbar Lockup (`x: 1064, width: 312`): centered navbar lockup (`28px` mark + `freyja` 28px SemiBold `-1.4px` tracking, matching `.navbar__logo` and `.navbar__title` in `src/css/custom.css`).
- [x] Step 2: Take a `screenshot` of Board `01 / Logo and construction` via FigCraft MCP and verify alignment, zero clipping, and legibility.
- [x] Step 3: Save `freyja` to `<worktree>/brand/freyja.figcraft` via FigCraft MCP `file.save`, run `test -s brand/freyja.figcraft`, and commit `brand/freyja.figcraft`.

### Task 3: Board 02 Color system → verify: `test -s brand/freyja.figcraft` exits 0

**Blocked by:** Task 2

**Files:**
- Modify: `brand/freyja.figcraft`

- [x] Step 1: Build Board `02 / Color system` at `x: 0, y: 1388, width: 1440, height: 1040`, fill `#1b2026`, stroke `#3c4654` 1px, clip `true`:
  - Header Bar (`02 | Color system`, right meta `Nordic slate charcoal and burnished amber | src/css/tokens.css`).
  - Row 1 (`DARK GROUND & RULES`, 4 swatch cards at `y: 112`, height `164`, width `312`, gap `24`, `#22272e` card with `#3c4654` 1px border and `cornerRadius: 8`):
    - `#1B2026` / `--color-paper` / `Primary dark ground`
    - `#22272E` / `--color-paper-2` / `Elevated slate surface and code`
    - `#2C333D` / `--color-paper-3` / `Active menu and highlight`
    - `#3C4654` / `--color-rule` / `Hairline borders and rules`
  - Row 2 (`LIGHT GROUND & RULES`, 4 swatch cards at `y: 316`, height `164`, width `312`, gap `24`):
    - `#F6F7F9` / `--color-paper` / `Primary light paper`
    - `#ECEFF3` / `--color-paper-2` / `Secondary reading surface`
    - `#E1E6EC` / `--color-paper-3` / `Active light surface`
    - `#CFD6DF` / `--color-rule` / `Light mode hairline rules`
  - Row 3 (`BURNISHED AMBER & SEMANTIC`, 6 swatch cards at `y: 520`, height `164`, width `204`, gap `18`):
    - `#F2AA40` / `--color-accent` (dark) / `Emblem gold and dark accent`
    - `#F7BE66` / `--color-accent-hover` (dark) / `Dark accent hover`
    - `#9A5804` / `--color-accent` (light) / `WCAG AA light accent`
    - `#7C4602` / `--color-accent-hover` (light) / `Light accent hover`
    - `#F0946D` / `--color-amber` (dark) / `Pre-1.0 note and numbers`
    - `#9C3F1C` / `--color-amber` (light) / `Light warning and numbers`
  - Row 4 (`INK & CODE SYNTAX`, 6 swatch cards at `y: 724`, height `164`, width `204`, gap `18`):
    - `#EEF1F5` / `--color-ink` (dark) / `Primary dark-mode ink`
    - `#C6CED8` / `--color-ink-2` (dark) / `Secondary dark copy`
    - `#9AA5B3` / `--color-muted` (dark) / `Muted captions and meta`
    - `#1E242B` / `--color-ink` (light) / `Primary light-mode ink`
    - `#8FD4A4` / `--color-code-string` / `Rust string literal`
    - `#8EC2F0` / `--color-code-function` / `Rust function and type`
  - Row 5 (`CONTRAST PAIRINGS (WCAG 2.1)`, 6 horizontal pills at `y: 932`, height `56`, width `204`, gap `18`, `cornerRadius: 6`, using exact computed ratios):
    - `Aa  ink / paper` (`#eef1f5` on `#1b2026`, `14.5:1 AAA`)
    - `Aa  gold / paper` (`#f2aa40` on `#1b2026`, `8.3:1 AAA`)
    - `Aa  ink / gold` (`#1b2026` on `#f2aa40`, `8.3:1 AAA`)
    - `Aa  muted / paper` (`#9aa5b3` on `#1b2026`, `6.6:1 AA`)
    - `Aa  light ink` (`#1e242b` on `#f6f7f9`, `14.6:1 AAA`)
    - `Aa  light accent` (`#9a5804` on `#f6f7f9`, `5.2:1 AA`)
- [x] Step 2: Take a `screenshot` of Board `02 / Color system` via FigCraft MCP and check swatch readability (dark text on bright swatches, light text on dark swatches) and alignment.
- [x] Step 3: Save `freyja` to `<worktree>/brand/freyja.figcraft` via FigCraft MCP `file.save`, run `test -s brand/freyja.figcraft`, and commit `brand/freyja.figcraft`.

### Task 4: Board 03 Typography and applications and Board 04 Social Card 1200x630 → verify: `test -s brand/freyja.figcraft` exits 0

**Blocked by:** Task 3

**Files:**
- Modify: `brand/freyja.figcraft`

- [x] Step 1: Build Board `03 / Typography and applications` at `x: 0, y: 2492, width: 1440, height: 980`, fill `#1b2026`, stroke `#3c4654` 1px, clip `true`:
  - Header Bar (`03 | Typography and applications`, right meta `IBM Plex Sans + IBM Plex Mono | 4px and 8px radii | 1px hairline grammar`).
  - Left column (`x: 64, width: 620`):
    - Type Scale Card (`y: 84, height: 540`, fill `#22272e`, stroke `#3c4654` 1px, `cornerRadius: 8`): header `TYPE SCALE` + `IBM Plex Sans 400, 500, 600 | IBM Plex Mono 400, 500` and 6 stacked specimen rows:
      1. `DISPLAY` (`44px / SemiBold / -0.045em` preview of `--text-display`): `One agent, Any Model`
      2. `SECTION` (`30px / Medium / -0.035em` preview of `--text-section`): `A path from prompt to agent.`
      3. `TITLE` (`22px / Medium / 1.25` preview of `--text-title`): `Rust types in. Tools out.`
      4. `LEAD` (`17px / Regular / 1.6` preview of `--text-lead`): `Build provider-neutral AI agents with typed Rust tools.`
      5. `BODY` (`14px / Regular / 1.65` preview of `--text-md`): `#[tool] derives the argument schema and executor. The agent runs the loop.`
      6. `MONO` (`14px / Medium / IBM Plex Mono`): `$ cargo add freyja`
    - UI Grammar Card (`y: 648, height: 276`, fill `#22272e`, stroke `#3c4654` 1px, `cornerRadius: 8`): header `UI GRAMMAR (4px / 8px RADIUS, 1px RULES)` containing:
      - Mini Navbar strip (`#1b2026`, bottom rule `#3c4654`, 20px emblem + `freyja`, links `Guide`, `Providers`, `Reference`, right `GitHub`).
      - Action row (`Get started` primary button fill `#f2aa40` text `#1b2026` radius 4px + `Read the API` underlined `#f2aa40` text link + provider tabs `OpenAI` active with `#f2aa40` bottom bar, `Anthropic`, `Gemini`).
      - Install command box (`#1b2026`, border `#3c4654`, `$ cargo add freyja` in IBM Plex Mono + `Copy` button).
  - Right column (`x: 708, width: 668`):
    - Social Preview Card (`y: 84, height: 396`, fill `#22272e`, stroke `#3c4654` 1px, `cornerRadius: 8`): header `SOCIAL PREVIEW (OPEN GRAPH CARD)` and `1200 x 630 px @ 0.5x`, containing a 600x315 scaled preview of `static/img/social-card.svg` (left slate panel `#1b2026`, right `#22272e` panel, `#3c4654` hairlines, `freyja` lockup, `One agent,` / `Any Model`, `cargo add freyja`, right-side amber emblem, `OpenAI / Anthropic / Gemini`).
    - Bottom right split (`y: 504, height: 420`):
      - Avatars & App Tiles Card (`x: 708, width: 322`, fill `#22272e`, stroke `#3c4654` 1px, `cornerRadius: 8`): `AVATARS & APP TILES` showing `apple-touch-icon` (90x90 square `#22272e` tile with amber emblem), `freyja-favicon` (90x90 `cornerRadius: 20` `#22272e` tile), `Amber tile` (72x72 `#f2aa40` tile with `#1b2026` emblem), and `Light tile` (72x72 `#f6f7f9` tile with `#9a5804` emblem).
      - Badges & Metadata Card (`x: 1054, width: 322`, fill `#22272e`, stroke `#3c4654` 1px, `cornerRadius: 8`): `BADGES & COLOPHON` showing key-value badge chips (`crate | freyja`, `rust | 1.88+`, `license | MIT`, `providers | OpenAI / Anthropic / Gemini`) and mini footer colophon (`20px` emblem + `Freyja is open source, under the MIT license.`).
- [x] Step 2: Build Board `04 / Social Card 1200x630` at `x: 0, y: 3536, width: 1200, height: 630`, fill `#1b2026`, clip `true`, matching `static/img/social-card.svg` 1:1 with native FigCraft layers:
  - Right panel rect (`x: 756, y: 0, width: 444, height: 630`, fill `#22272e`).
  - Divider rules (`#3c4654` 1px): vertical at `x: 756, y: 0, height: 630`, top horizontal `x: 72, y: 56, width: 1056`, bottom horizontal `x: 72, y: 574, width: 1056`.
  - Top-left lockup (`x: 72, y: 96`): 46x46 bare `#f2aa40` emblem + `freyja` (IBM Plex Sans SemiBold 38px `-1.8px` tracking `#eef1f5`).
  - Hero display lines: `One agent,` (`x: 72, y: 218`, IBM Plex Sans Medium 78px `-3.2px` tracking `#eef1f5`) and `Any Model` (`x: 72, y: 306`, IBM Plex Sans Medium 78px `-3.2px` tracking `#f2aa40`).
  - Install pill (`x: 72, y: 472, width: 260, height: 48, cornerRadius: 6`, fill `#22272e`, stroke `#3c4654` 1px) with `cargo add freyja` (`IBM Plex Mono` Medium 20px `#e6ebf1`).
  - Right emblem (`x: 838, y: 118`, 280x280 bare `#f2aa40` 5-path vector) plus centered captions `OpenAI / Anthropic / Gemini` (`y: 432`, IBM Plex Mono 14px `1.4px` tracking `#9aa5b3`) and `Typed tools, streaming, and memory` (`y: 464`, IBM Plex Sans 16px `#c6ced8`).
  - Footer strip (`y: 590`): `Provider-neutral Rust AI agents` (`x: 72`, IBM Plex Sans 14px `#9aa5b3`) and `MIT license` (`x: 1128` right-aligned, IBM Plex Sans Medium 14px `#f2aa40`).
  - Attach PNG (`1x`) and SVG export settings via `export.add` to Board `04 / Social Card 1200x630`.
- [x] Step 3: Take `screenshot`s of Board `03 / Typography and applications` and Board `04 / Social Card 1200x630`, verify zero text overlaps and zero missing fonts (`file.fontReport`).
- [x] Step 4: Save `freyja` to `<worktree>/brand/freyja.figcraft` via FigCraft MCP `file.save`, run `test -s brand/freyja.figcraft`, and commit `brand/freyja.figcraft`.

### Task 5: Export standalone SVG logo kit and add brand-kit test → verify: `npm test` exits 0

**Blocked by:** Task 4

**Files:**
- Create: `brand/svg/logo-mark-primary.svg`
- Create: `brand/svg/logo-mark-dark.svg`
- Create: `brand/svg/logo-mark-inverse.svg`
- Create: `brand/svg/logo-mark-light.svg`
- Create: `brand/svg/logo-mark-mono.svg`
- Create: `brand/svg/logo-lockup-primary.svg`
- Create: `brand/svg/logo-lockup-light.svg`
- Create: `brand/svg/logo-lockup-stacked.svg`
- Create: `test/figcraft-brand-kit.test.mjs`

- [x] Step 1: Ensure `<worktree>/brand/svg` exists. Using FigCraft MCP `inspect_document` (outline) on `freyja`, look up the node ids of the 8 `COMPONENT` layers inside Board `00 / Logo components`.
- [x] Step 2: Export each of the 8 components via FigCraft MCP `file.exportSvg` with `svgOutlineText: true` (so wordmark lockups render as pure vector `<path>` geometry with no font dependency) to the corresponding file under `<worktree>/brand/svg/`:
  - `Logo/Mark/Primary` to `brand/svg/logo-mark-primary.svg`
  - `Logo/Mark/Dark` to `brand/svg/logo-mark-dark.svg`
  - `Logo/Mark/Inverse` to `brand/svg/logo-mark-inverse.svg`
  - `Logo/Mark/Light` to `brand/svg/logo-mark-light.svg`
  - `Logo/Mark/Mono` to `brand/svg/logo-mark-mono.svg`
  - `Logo/Lockup/Primary` to `brand/svg/logo-lockup-primary.svg`
  - `Logo/Lockup/Light` to `brand/svg/logo-lockup-light.svg`
  - `Logo/Lockup/Stacked` to `brand/svg/logo-lockup-stacked.svg`
- [x] Step 3: Create `test/figcraft-brand-kit.test.mjs`:

```js
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFile, stat} from 'node:fs/promises'
import {optimize} from 'svgo'

const brandDir = new URL('../brand/', import.meta.url)
const svgDir = new URL('../brand/svg/', import.meta.url)

const EXPORTED_SVGS = [
  {name: 'logo-mark-primary.svg', colors: ['#22272e', '#f2aa40']},
  {name: 'logo-mark-dark.svg', colors: ['#f2aa40']},
  {name: 'logo-mark-inverse.svg', colors: ['#f2aa40', '#1b2026']},
  {name: 'logo-mark-light.svg', colors: ['#f6f7f9', '#9a5804']},
  {name: 'logo-mark-mono.svg', colors: ['#2c333d', '#eef1f5']},
  {name: 'logo-lockup-primary.svg', colors: ['#f2aa40', '#eef1f5']},
  {name: 'logo-lockup-light.svg', colors: ['#22272e', '#f2aa40', '#1e242b']},
  {name: 'logo-lockup-stacked.svg', colors: ['#22272e', '#f2aa40', '#eef1f5']}
]

test('freyja.figcraft brand document exists and is non-empty', async () => {
  const info = await stat(new URL('freyja.figcraft', brandDir))
  assert.ok(info.isFile(), 'brand/freyja.figcraft must be a regular file')
  assert.ok(info.size > 0, 'brand/freyja.figcraft must not be empty')
})

test('all FigCraft-exported brand SVGs are valid pure-vector assets using Freyja tokens', async () => {
  for (const asset of EXPORTED_SVGS) {
    const content = await readFile(new URL(asset.name, svgDir), 'utf8')
    assert.match(content, /<svg\b[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, `${asset.name}: missing svg root or xmlns`)
    assert.match(content, /<\/svg>\s*$/, `${asset.name}: missing closing svg tag`)
    assert.match(content, /viewBox="0 0 [\d.]+ [\d.]+"/, `${asset.name}: must declare numeric viewBox`)
    assert.match(content, /<path\b/, `${asset.name}: must contain vector path geometry`)
    assert.doesNotMatch(content, /<image\b/i, `${asset.name}: must not embed raster images`)
    assert.doesNotMatch(content, /<script\b/i, `${asset.name}: must not contain script elements`)
    const lower = content.toLowerCase()
    for (const color of asset.colors) {
      assert.ok(lower.includes(color), `${asset.name}: expected brand color ${color}`)
    }
    const optimized = optimize(content, {path: asset.name})
    assert.ok(optimized.data.length > 0, `${asset.name}: svgo failed to optimize`)
  }
})
```

- [x] Step 4: Run `npm test` and verify every test passes.
- [x] Step 5: Commit `brand/svg/` and `test/figcraft-brand-kit.test.mjs`.
