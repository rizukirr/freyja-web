# site-brand-assets: Implementation Plan

**Spec:** docs/specs/2026-12-08-site-brand-assets-design.md
**Goal:** Replace the Docusaurus website's logo marks, outlined wordmarks, favicon, Apple touch icon, and Open Graph social card with clean pure-vector exports from `brand/freyja.figcraft`, wire new icon filenames in `docusaurus.config.js`, and update deterministic PNG generation, unit tests, browser checks, and documentation.
**Architecture:** Task 1 disables redundant `clip` flags on FigCraft rounded-badge components and Board 04 so FigCraft exports `<defs>`-free, `id`-free pure-vector SVGs, updates `brand/freyja.figcraft` and `brand/svg/*.svg`, and places the six website SVGs under `static/img/`. Task 2 updates `scripts/build-brand-assets.mjs` to render the deterministic PNGs (`social-card.png` and new `freyja-touch-icon.png`) from the new SVGs and wires the new icon filenames into `docusaurus.config.js` and `README.md`, removing superseded icon files. Task 3 updates `test/brand-identity.test.mjs` and `scripts/check-browser.mjs` and verifies `npm test`, `npm run build`, and live browser checks.

## Global constraints

- All FigCraft edits and exports go through the FigCraft MCP server attached to `127.0.0.1:7979` targeting document `3` (`freyja`). Never touch `libterm` (`id: 2`).
- Under `trailingSlash: true`, use new filenames `static/img/freyja-icon.svg` and `static/img/freyja-touch-icon.png` rather than reusing `freyja-favicon.svg` or `apple-touch-icon.png` (`AGENTS.md`).
- Every SVG in `brand/svg/` and `static/img/` (for the 6 brand SVGs) must have zero `<defs>`, zero `id="..."` attributes, zero `<text>`, zero `<image>`, and zero `<script>` elements, and parse cleanly through `svgo`.
- Never modify `src/css/tokens.css`, `src/pages/index.js`, `static/img/diagrams/*`, or `test/diagrams.test.mjs`.
- No new npm dependencies.
- Run limits: at most 3 verify rounds, at most $0 on paid runs.

### Task 1: Export clean defs-free vector SVGs from FigCraft into brand/svg and static/img → verify: `node --test test/figcraft-brand-kit.test.mjs` exits 0

**Blocked by:** none

**Files:**
- Modify: `brand/freyja.figcraft`
- Modify: `brand/svg/logo-mark-primary.svg`
- Modify: `brand/svg/logo-mark-dark.svg`
- Modify: `brand/svg/logo-mark-inverse.svg`
- Modify: `brand/svg/logo-mark-light.svg`
- Modify: `brand/svg/logo-mark-mono.svg`
- Modify: `brand/svg/logo-lockup-primary.svg`
- Modify: `brand/svg/logo-lockup-light.svg`
- Modify: `brand/svg/logo-lockup-stacked.svg`
- Modify: `static/img/logo-mark.svg`
- Modify: `static/img/logo-mark-dark.svg`
- Modify: `static/img/logo-wordmark.svg`
- Modify: `static/img/logo-wordmark-dark.svg`
- Modify: `static/img/social-card.svg`
- Create: `static/img/freyja-icon.svg`
- Delete: `static/img/freyja-favicon.svg`
- Delete: `static/img/favicon.svg`

- [ ] Step 1: On FigCraft document `3` (`freyja`), inspect Board `00 / Logo components` (`id: 2`) and Board `04 / Social Card 1200x630` (`id: 590`) to confirm the node ids of every rounded badge frame (`Logo/Mark/Primary` `7`, `Logo/Mark/Inverse` `19`, `Logo/Mark/Light` `25`, `Logo/Mark/Mono` `31`, the `Badge` child inside `Logo/Lockup/Light` `45`, the `Badge` child inside `Logo/Lockup/Stacked` `53`, and Board 04 `590`).
- [ ] Step 2: Set `clip: false` via `set_properties` on document `3` for those rounded badge frames and Board `04 / Social Card 1200x630` (none of their children overflow their bounds, so `clip: false` preserves identical pixels while removing `<defs><clipPath id="clip1">` from SVG exports). Confirm visually with a `screenshot` of Board 00 and Board 04, then save document `3` via `file.saveAs` to `/home/rizukirr/Projects/freyja-web/.vibe-worktrees/site-brand-assets/brand/freyja.figcraft`.
- [ ] Step 3: Re-export all 8 logo components from document `3` via FigCraft MCP `run_command` (`file.exportSvg`, `svgOutlineText: true`) into `/home/rizukirr/Projects/freyja-web/.vibe-worktrees/site-brand-assets/brand/svg/`:
  - `7` (`Logo/Mark/Primary`) to `brand/svg/logo-mark-primary.svg`
  - `13` (`Logo/Mark/Dark`) to `brand/svg/logo-mark-dark.svg`
  - `19` (`Logo/Mark/Inverse`) to `brand/svg/logo-mark-inverse.svg`
  - `25` (`Logo/Mark/Light`) to `brand/svg/logo-mark-light.svg`
  - `31` (`Logo/Mark/Mono`) to `brand/svg/logo-mark-mono.svg`
  - `37` (`Logo/Lockup/Primary`) to `brand/svg/logo-lockup-primary.svg`
  - `45` (`Logo/Lockup/Light`) to `brand/svg/logo-lockup-light.svg`
  - `53` (`Logo/Lockup/Stacked`) to `brand/svg/logo-lockup-stacked.svg`
- [ ] Step 4: Export Board `04 / Social Card 1200x630` (`id: 590`) from document `3` via `file.exportSvg` (`svgOutlineText: true`) to `/home/rizukirr/Projects/freyja-web/.vibe-worktrees/site-brand-assets/static/img/social-card.svg`.
- [ ] Step 5: Copy the clean exports into `static/img/` and add `role="img"` and `aria-label` on each `<svg>` root (keeping `brand/svg/*.svg` and `static/img/*.svg` free of `<defs>`, `id="..."`, `<text>`, `<image>`, and `<script>`):
  - `brand/svg/logo-mark-primary.svg` to `static/img/logo-mark.svg` (`aria-label="Freyja mark"`) and `static/img/freyja-icon.svg` (`aria-label="Freyja"`)
  - `brand/svg/logo-mark-dark.svg` to `static/img/logo-mark-dark.svg` (`aria-label="Freyja mark"`)
  - `brand/svg/logo-lockup-light.svg` to `static/img/logo-wordmark.svg` (`aria-label="Freyja"`)
  - `brand/svg/logo-lockup-primary.svg` to `static/img/logo-wordmark-dark.svg` (`aria-label="Freyja"`)
  - Add `role="img" aria-label="Freyja: One agent, Any Model"` on `static/img/social-card.svg`
  - Delete superseded `static/img/freyja-favicon.svg` and `static/img/favicon.svg`.
- [ ] Step 6: Verify zero `<defs>`, zero `id="`, and zero `<text>` across all 8 `brand/svg/*.svg` and all 6 `static/img/*.svg` brand files, and run `node --test test/figcraft-brand-kit.test.mjs`.

### Task 2: Wire new icons and assets into build script, docusaurus.config.js, and README → verify: `npm run build:brand && test -s static/img/freyja-touch-icon.png && test -s static/img/social-card.png` exits 0

**Blocked by:** Task 1

**Files:**
- Modify: `scripts/build-brand-assets.mjs:1-78`
- Modify: `docusaurus.config.js:40-50`
- Modify: `README.md:71-77`
- Modify: `static/img/social-card.png`
- Create: `static/img/freyja-touch-icon.png`
- Delete: `static/img/apple-touch-icon.png`

- [ ] Step 1: Replace `scripts/build-brand-assets.mjs` so it builds `static/img/social-card.png` (1200x630) and `static/img/freyja-touch-icon.png` (180x180) deterministically from the FigCraft-exported `static/img/social-card.svg` and `static/img/logo-mark-dark.svg` without duplicated hardcoded paths:

```js
import assert from 'node:assert/strict'
import {existsSync, readFileSync} from 'node:fs'
import {dirname, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import puppeteer from 'puppeteer-core'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const executablePath = [
  process.env.CHROME_PATH,
  '/usr/bin/chromium',
  '/usr/bin/google-chrome',
  '/opt/brave-bin/brave',
  '/usr/bin/brave'
].find(path => path && existsSync(path))

if (!executablePath) {
  throw new Error('Set CHROME_PATH to a Chrome, Chromium, or Brave executable.')
}

function readPngSize(filePath) {
  const buffer = readFileSync(filePath)
  const signature = '89504e470d0a1a0a'
  assert.equal(buffer.subarray(0, 8).toString('hex'), signature, `${filePath}: invalid PNG signature`)
  assert.equal(buffer.subarray(12, 16).toString('ascii'), 'IHDR', `${filePath}: missing IHDR chunk`)
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20)
  }
}

const socialSvg = readFileSync(resolve(root, 'static/img/social-card.svg'), 'utf8')
const markDarkSvg = readFileSync(resolve(root, 'static/img/logo-mark-dark.svg'), 'utf8')
const touchIconHtml = `<div style="width:180px;height:180px;background:#22272e;display:flex;align-items:center;justify-content:center;"><div style="width:135px;height:135px;">${markDarkSvg}</div></div>`

const outputs = [
  {file: resolve(root, 'static/img/social-card.png'), body: socialSvg, width: 1200, height: 630},
  {file: resolve(root, 'static/img/freyja-touch-icon.png'), body: touchIconHtml, width: 180, height: 180}
]

const browser = await puppeteer.launch({executablePath, headless: true})
try {
  const page = await browser.newPage()
  for (const target of outputs) {
    await page.setViewport({width: target.width, height: target.height, deviceScaleFactor: 1})
    await page.setContent(`<!doctype html><html><head><style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: ${target.width}px; height: ${target.height}px; overflow: hidden; }
      svg { display: block; width: 100%; height: 100%; }
    </style></head><body>${target.body}</body></html>`, {waitUntil: 'load'})
    await page.screenshot({path: target.file, type: 'png'})
    const size = readPngSize(target.file)
    assert.deepEqual(size, {width: target.width, height: target.height}, `${target.file}: unexpected PNG size`)
  }
} finally {
  await browser.close()
}
```

- [ ] Step 2: Update `docusaurus.config.js`:
  - Change line 42 from `favicon: 'img/freyja-favicon.svg',` to `favicon: 'img/freyja-icon.svg',`.
  - Change line 46 from `href: \`\${baseUrl}img/apple-touch-icon.png\`` to `href: \`\${baseUrl}img/freyja-touch-icon.png\``.
- [ ] Step 3: Delete superseded `static/img/apple-touch-icon.png`.
- [ ] Step 4: Update `README.md` line 75 under `## Design files` to name `brand/freyja.figcraft`, `brand/svg/`, and the updated `static/img/` assets (`logo-mark.svg`, `logo-mark-dark.svg`, `logo-wordmark.svg`, `logo-wordmark-dark.svg`, `freyja-icon.svg`, `freyja-touch-icon.png`, `social-card.svg`, and `social-card.png`).
- [ ] Step 5: Run `npm run build:brand && test -s static/img/freyja-touch-icon.png && test -s static/img/social-card.png`.

### Task 3: Update brand-identity tests and headless browser checks → verify: `npm test && npm run build` exits 0

**Blocked by:** Task 2

**Files:**
- Modify: `test/brand-identity.test.mjs:1-69`
- Modify: `test/figcraft-brand-kit.test.mjs:1-42`
- Modify: `scripts/check-browser.mjs:135-149`

- [ ] Step 1: Update `test/brand-identity.test.mjs` to validate all 6 new FigCraft-exported `static/img/` SVGs (pure vector `<path>` geometry, zero `<defs>`, zero `id=`, zero `<text>`, zero `<image>`, zero `<script>`, SVGO valid, expected brand hex colors), the 2 PNGs (`freyja-touch-icon.png`, `social-card.png`), and the new `docusaurus.config.js` icon wiring (`freyja-icon.svg`, `freyja-touch-icon.png`):

```js
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFile} from 'node:fs/promises'
import {optimize} from 'svgo'
import config from '../docusaurus.config.js'

const imgDir = new URL('../static/img/', import.meta.url)

const BRAND_SVGS = [
  {name: 'logo-mark.svg', colors: ['#22272e', '#3c4654', '#f2aa40']},
  {name: 'logo-mark-dark.svg', colors: ['#f2aa40']},
  {name: 'logo-wordmark.svg', colors: ['#22272e', '#f2aa40', '#1e242b']},
  {name: 'logo-wordmark-dark.svg', colors: ['#f2aa40', '#eef1f5']},
  {name: 'freyja-icon.svg', colors: ['#22272e', '#3c4654', '#f2aa40']},
  {name: 'social-card.svg', colors: ['#1b2026', '#22272e', '#3c4654', '#f2aa40', '#eef1f5']}
]

const BRAND_PNGS = [
  {name: 'freyja-touch-icon.png', width: 180, height: 180},
  {name: 'social-card.png', width: 1200, height: 630}
]

test('all brand SVGs are valid standalone pure-vector assets using the Freyja brand palette', async () => {
  for (const asset of BRAND_SVGS) {
    const content = await readFile(new URL(asset.name, imgDir), 'utf8')
    assert.match(content, /^<svg\b[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, `${asset.name}: missing svg root or xmlns`)
    assert.match(content, /<\/svg>\s*$/, `${asset.name}: missing closing svg tag`)
    assert.match(content, /viewBox="0 0 [\d.]+ [\d.]+"/, `${asset.name}: must declare numeric viewBox`)
    assert.match(content, /<path\b/, `${asset.name}: must contain vector path geometry`)
    assert.doesNotMatch(content, /<defs\b/, `${asset.name}: must not use <defs>`)
    assert.doesNotMatch(content, /\bid="/, `${asset.name}: must not use id attributes`)
    assert.doesNotMatch(content, /<text\b/i, `${asset.name}: must outline text as vector paths`)
    assert.doesNotMatch(content, /<image\b/i, `${asset.name}: must not embed raster images`)
    assert.doesNotMatch(content, /<script\b/i, `${asset.name}: must not contain script elements`)
    for (const color of asset.colors) {
      assert.ok(content.toLowerCase().includes(color), `${asset.name}: expected brand color ${color}`)
    }
    optimize(content, {path: asset.name})
  }
})

test('brand PNG exports are valid PNGs with expected dimensions', async () => {
  for (const asset of BRAND_PNGS) {
    const buffer = await readFile(new URL(asset.name, imgDir))
    assert.equal(buffer.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${asset.name}: invalid PNG header`)
    assert.equal(buffer.subarray(12, 16).toString('ascii'), 'IHDR', `${asset.name}: missing IHDR chunk`)
    assert.equal(buffer.readUInt32BE(16), asset.width, `${asset.name}: unexpected width`)
    assert.equal(buffer.readUInt32BE(20), asset.height, `${asset.name}: unexpected height`)
  }
})

test('docusaurus.config.js wires every visual identity asset', () => {
  assert.equal(config.favicon, 'img/freyja-icon.svg')
  assert.notEqual(config.favicon, 'img/favicon.svg')
  assert.notEqual(config.favicon, 'img/freyja-favicon.svg')
  assert.match(config.favicon, /^img\/[a-z0-9-]+\.svg$/)
  assert.equal(config.themeConfig.image, 'img/social-card.png')
  assert.equal(config.themeConfig.navbar.logo.src, 'img/logo-mark.svg')
  assert.equal(config.themeConfig.navbar.logo.srcDark, 'img/logo-mark-dark.svg')
  assert.equal(config.themeConfig.navbar.logo.alt, '')
  assert.equal(config.themeConfig.footer.logo.src, 'img/logo-mark.svg')
  assert.equal(config.themeConfig.footer.logo.srcDark, 'img/logo-mark-dark.svg')
  assert.equal(config.themeConfig.footer.logo.alt, 'Freyja')
  const headTags = config.headTags || []
  assert.ok(headTags.some(tag => tag.tagName === 'link' && tag.attributes?.rel === 'apple-touch-icon' && tag.attributes?.href?.endsWith('img/freyja-touch-icon.png')))
  assert.ok(headTags.some(tag => tag.tagName === 'meta' && tag.attributes?.name === 'theme-color' && tag.attributes?.content === '#f6f7f9'))
  assert.ok(headTags.some(tag => tag.tagName === 'meta' && tag.attributes?.name === 'theme-color' && tag.attributes?.content === '#1b2026'))
  const metadata = config.themeConfig.metadata || []
  assert.ok(metadata.some(entry => entry.property === 'og:image:alt' && entry.content.length > 0))
  assert.ok(metadata.some(entry => entry.name === 'twitter:image:alt' && entry.content.length > 0))
})
```

- [ ] Step 2: Tighten `test/figcraft-brand-kit.test.mjs` to also assert zero `<defs>`, zero `id="`, and zero `<text>` on all 8 `brand/svg/*.svg` files.
- [ ] Step 3: Update `scripts/check-browser.mjs` lines 139 through 146 to assert `img/freyja-icon.svg` (HTTP 200, `image/svg+xml`, contains `<path`, `#f2aa40`, and `#22272e` case-insensitively) and `img/freyja-touch-icon.png`.
- [ ] Step 4: Run `npm test && npm run build`.
