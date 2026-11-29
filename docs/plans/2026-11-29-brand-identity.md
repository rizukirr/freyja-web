# Brand identity: implementation plan

**Spec:** docs/specs/2026-11-29-brand-identity-design.md
**Goal:** Design and save the Freyja brand asset suite under `static/img/`, wire every visual identity surface across Docusaurus, and verify all assets and layouts with unit and browser checks.
**Architecture:** Six hand-crafted standalone SVG files establish the geometric Norse Fehu-wing emblem across light, dark, favicon, wordmark, and social card formats. A zero-dependency Node script using the already-installed `puppeteer-core` and local `@fontsource` IBM Plex fonts renders deterministic PNG exports (`apple-touch-icon.png` and `social-card.png`). Native Docusaurus configuration fields (`favicon`, `headTags`, `themeConfig.image`, `themeConfig.metadata`, `navbar.logo`, `footer.logo`) and small CSS alignment rules deploy the identity across light mode, dark mode, mobile viewports, and JavaScript-disabled HTML.

## Global constraints
- Zero new dependencies in `package.json`. Use Docusaurus's built-in `navbar.logo`, `footer.logo`, `favicon`, `headTags`, `themeConfig.image`, and `themeConfig.metadata`, plus the already-installed `puppeteer-core` and `svgo` packages.
- Every brand SVG in `static/img/` must be valid standalone SVG with `xmlns="http://www.w3.org/2000/svg"`, numeric `viewBox`, zero `<script>` tags, zero `<defs>` or `id` attributes, and must pass `svgo` parsing without error.
- Palette values must stay locked to `src/css/tokens.css`: light mode uses `#f8f6f0` (paper), `#efeee6` (paper-2), `#202722` (ink), `#59645d` (muted), `#cdd3c7` (rule), `#245b45` (accent), and `#8b571e` (amber), while dark mode uses `#151b18` (paper), `#e8ede7` (ink), `#96c9a9` (accent), and `#e6b76f` (amber).
- `static/img/apple-touch-icon.png` must be a valid PNG with dimensions 180x180, and `static/img/social-card.png` must be a valid PNG with dimensions 1200x630.
- The navbar logo and footer logo must render without broken images (`naturalWidth > 0`) in both light and dark modes, with JavaScript enabled and disabled, and must not cause horizontal overflow on 375px viewports.
- Run limits: at most 3 verify rounds, at most $0 on paid runs.

### Task 1: Create standalone brand SVG assets → verify: every brand SVG file listed in Task 1 exists in static/img/ and passes svgo parsing with exit status 0

**Blocked by:** none

**Files:**
- Create: `static/img/logo-mark.svg`
- Create: `static/img/logo-mark-dark.svg`
- Create: `static/img/logo-wordmark.svg`
- Create: `static/img/logo-wordmark-dark.svg`
- Create: `static/img/social-card.svg`
- Modify: `static/img/favicon.svg:1`

- [x] Step 1: Write `static/img/logo-mark.svg`:
```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" role="img" aria-label="Freyja mark">
  <path d="M4 2H14V17L44 2V11L14 26V33L38 21V30L14 42V46H4Z" fill="#245b45"/>
  <path d="M38 34L44 40L38 46L32 40Z" fill="#8b571e"/>
</svg>
```

- [x] Step 2: Write `static/img/logo-mark-dark.svg`:
```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" role="img" aria-label="Freyja mark">
  <path d="M4 2H14V17L44 2V11L14 26V33L38 21V30L14 42V46H4Z" fill="#96c9a9"/>
  <path d="M38 34L44 40L38 46L32 40Z" fill="#e6b76f"/>
</svg>
```

- [x] Step 3: Write `static/img/logo-wordmark.svg`:
```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 184 48" role="img" aria-label="Freyja">
  <path d="M4 2H14V17L44 2V11L14 26V33L38 21V30L14 42V46H4Z" fill="#245b45"/>
  <path d="M38 34L44 40L38 46L32 40Z" fill="#8b571e"/>
  <text x="56" y="36" font-family="'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="36" font-weight="600" letter-spacing="-1.8" fill="#202722">freyja</text>
</svg>
```

- [x] Step 4: Write `static/img/logo-wordmark-dark.svg`:
```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 184 48" role="img" aria-label="Freyja">
  <path d="M4 2H14V17L44 2V11L14 26V33L38 21V30L14 42V46H4Z" fill="#96c9a9"/>
  <path d="M38 34L44 40L38 46L32 40Z" fill="#e6b76f"/>
  <text x="56" y="36" font-family="'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="36" font-weight="600" letter-spacing="-1.8" fill="#e8ede7">freyja</text>
</svg>
```

- [x] Step 5: Replace `static/img/favicon.svg`:
```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Freyja">
  <rect width="64" height="64" rx="14" fill="#245b45"/>
  <path d="M12 10H22V25L52 10V19L22 34V41L46 29V38L22 50V54H12Z" fill="#f8f6f0"/>
  <path d="M46 42L52 48L46 54L40 48Z" fill="#e6b76f"/>
</svg>
```

- [x] Step 6: Write `static/img/social-card.svg`:
```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" role="img" aria-label="Freyja: Rust agents. Your choice of provider.">
  <rect width="1200" height="630" fill="#f8f6f0"/>
  <rect x="760" y="0" width="440" height="630" fill="#efeee6"/>
  <line x1="760" y1="0" x2="760" y2="630" stroke="#cdd3c7" stroke-width="1"/>
  <line x1="72" y1="56" x2="1128" y2="56" stroke="#cdd3c7" stroke-width="1"/>
  <line x1="72" y1="574" x2="1128" y2="574" stroke="#cdd3c7" stroke-width="1"/>

  <g transform="translate(72 96)">
    <path d="M4 2H14V17L44 2V11L14 26V33L38 21V30L14 42V46H4Z" fill="#245b45"/>
    <path d="M38 34L44 40L38 46L32 40Z" fill="#8b571e"/>
    <text x="60" y="36" font-family="'IBM Plex Sans', sans-serif" font-size="38" font-weight="600" letter-spacing="-1.8" fill="#202722">freyja</text>
  </g>

  <text x="72" y="274" font-family="'IBM Plex Sans', sans-serif" font-size="66" font-weight="500" letter-spacing="-3" fill="#202722">Rust agents.</text>
  <text x="72" y="348" font-family="'IBM Plex Sans', sans-serif" font-size="66" font-weight="500" letter-spacing="-3" fill="#202722">Your choice of</text>
  <text x="72" y="422" font-family="'IBM Plex Sans', sans-serif" font-size="66" font-weight="500" letter-spacing="-3" fill="#245b45">provider.</text>

  <rect x="72" y="472" width="260" height="48" rx="6" fill="#e9ede4" stroke="#cdd3c7" stroke-width="1"/>
  <text x="96" y="503" font-family="'IBM Plex Mono', monospace" font-size="20" font-weight="500" fill="#243b2c">cargo add freyja</text>

  <rect x="852" y="138" width="256" height="256" rx="12" fill="#f8f6f0" stroke="#cdd3c7" stroke-width="1"/>
  <g transform="translate(888 174) scale(3.8333)">
    <path d="M4 2H14V17L44 2V11L14 26V33L38 21V30L14 42V46H4Z" fill="#245b45"/>
    <path d="M38 34L44 40L38 46L32 40Z" fill="#8b571e"/>
  </g>
  <text x="980" y="446" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="14" font-weight="400" letter-spacing="1.6" fill="#59645d">OPENAI / ANTHROPIC / GEMINI</text>
  <text x="980" y="476" text-anchor="middle" font-family="'IBM Plex Sans', sans-serif" font-size="16" font-weight="400" fill="#3e4c42">Typed tools, streaming, and memory</text>

  <text x="72" y="604" font-family="'IBM Plex Mono', monospace" font-size="13" font-weight="400" letter-spacing="1.4" fill="#59645d">PROVIDER-NEUTRAL RUST AI AGENTS</text>
  <text x="1128" y="604" text-anchor="end" font-family="'IBM Plex Mono', monospace" font-size="13" font-weight="500" letter-spacing="1.4" fill="#245b45">MIT LICENSE</text>
</svg>
```

- [x] Step 7: Run `node -e "import('node:fs').then(async fs => { const {optimize} = await import('svgo'); for (const name of ['logo-mark.svg','logo-mark-dark.svg','logo-wordmark.svg','logo-wordmark-dark.svg','favicon.svg','social-card.svg']) { const raw = fs.readFileSync('static/img/' + name, 'utf8'); if (!/^<svg\b[^>]*xmlns=\"http:\/\/www\.w3\.org\/2000\/svg\"/.test(raw) || /<defs\b|\bid=\"|<script\b/i.test(raw)) throw new Error('Invalid ' + name); optimize(raw, {path: name}); } console.log('OK'); })"`
- [x] Step 8: Commit

### Task 2: Add deterministic PNG asset export script and generate PNG assets → verify: npm run build:brand exits 0 and both generated PNG files exist with valid PNG headers matching the spec dimensions

**Blocked by:** Task 1

**Files:**
- Create: `scripts/build-brand-assets.mjs`
- Create: `static/img/apple-touch-icon.png`
- Create: `static/img/social-card.png`
- Modify: `package.json:6-12`

- [x] Step 1: Write `scripts/build-brand-assets.mjs`:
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

function fontFaceRule(family, weight, relativePath) {
  const bytes = readFileSync(resolve(root, relativePath)).toString('base64')
  return `@font-face { font-family: '${family}'; font-weight: ${weight}; font-style: normal; src: url('data:font/woff2;base64,${bytes}') format('woff2'); }`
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

const fontStyles = [
  fontFaceRule('IBM Plex Sans', 400, 'node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2'),
  fontFaceRule('IBM Plex Sans', 500, 'node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-500-normal.woff2'),
  fontFaceRule('IBM Plex Sans', 600, 'node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff2'),
  fontFaceRule('IBM Plex Mono', 400, 'node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2'),
  fontFaceRule('IBM Plex Mono', 500, 'node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2')
].join('\n')

const socialSvg = readFileSync(resolve(root, 'static/img/social-card.svg'), 'utf8')
const touchIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180">
  <rect width="180" height="180" fill="#245b45"/>
  <g transform="translate(30 30) scale(2.5)">
    <path d="M4 2H14V17L44 2V11L14 26V33L38 21V30L14 42V46H4Z" fill="#f8f6f0"/>
    <path d="M38 34L44 40L38 46L32 40Z" fill="#e6b76f"/>
  </g>
</svg>`

const outputs = [
  {file: resolve(root, 'static/img/social-card.png'), svg: socialSvg, width: 1200, height: 630},
  {file: resolve(root, 'static/img/apple-touch-icon.png'), svg: touchIconSvg, width: 180, height: 180}
]

const browser = await puppeteer.launch({executablePath, headless: true})
try {
  const page = await browser.newPage()
  for (const target of outputs) {
    await page.setViewport({width: target.width, height: target.height, deviceScaleFactor: 1})
    await page.setContent(`<!doctype html><html><head><style>${fontStyles}
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: ${target.width}px; height: ${target.height}px; overflow: hidden; }
      svg { display: block; width: ${target.width}px; height: ${target.height}px; }
    </style></head><body>${target.svg}</body></html>`, {waitUntil: 'load'})
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({path: target.file, type: 'png'})
    const size = readPngSize(target.file)
    assert.deepEqual(size, {width: target.width, height: target.height}, `${target.file}: unexpected PNG size`)
  }
} finally {
  await browser.close()
}
```

- [x] Step 2: Add `"build:brand": "node scripts/build-brand-assets.mjs"` to `scripts` in `package.json`:
```json
  "scripts": {
    "start": "docusaurus start --host 127.0.0.1",
    "build": "docusaurus build",
    "build:brand": "node scripts/build-brand-assets.mjs",
    "serve": "docusaurus serve --host 127.0.0.1",
    "test": "node --test test/*.test.mjs",
    "test:browser": "node scripts/check-browser.mjs"
  },
```

- [x] Step 3: Run `npm run build:brand`
- [x] Step 4: Inspect `static/img/apple-touch-icon.png` and `static/img/social-card.png` visually to verify crisp typography, alignment, and padding, and run `node -e "import('node:fs').then(fs => { for (const [p, w, h] of [['static/img/apple-touch-icon.png', 180, 180], ['static/img/social-card.png', 1200, 630]]) { const b = fs.readFileSync(p); if (b.readUInt32BE(16) !== w || b.readUInt32BE(20) !== h) throw new Error(p); } console.log('PNG_OK'); })"`
- [x] Step 5: Commit

### Task 3: Wire brand identity across Docusaurus config, styles, and README → verify: npm run build exits 0 and build/index.html contains apple-touch-icon, og:image, navbar logo, and footer logo markup

**Blocked by:** Task 2

**Files:**
- Modify: `docusaurus.config.js:22-105`
- Modify: `src/css/custom.css:24-39`
- Modify: `README.md:1-75`

- [ ] Step 1: Update `docusaurus.config.js` to derive `baseUrl` once, add `headTags` (`apple-touch-icon` and light/dark `theme-color`), add `themeConfig.image`, update `themeConfig.metadata`, and wire `navbar.logo` and `footer.logo`:
```js
const repository = process.env.GITHUB_REPOSITORY?.split('/')
const owner = repository?.[0] || 'rizukirr'
const project = repository?.[1] || 'freyja-web'
const baseUrl = process.env.BASE_URL || (project.endsWith('.github.io') ? '/' : `/${project}/`)
```
and in the exported config object:
```js
  baseUrl,
  headTags: [
    {tagName: 'link', attributes: {rel: 'apple-touch-icon', sizes: '180x180', href: `${baseUrl}img/apple-touch-icon.png`}},
    {tagName: 'meta', attributes: {name: 'theme-color', media: '(prefers-color-scheme: light)', content: '#245b45'}},
    {tagName: 'meta', attributes: {name: 'theme-color', media: '(prefers-color-scheme: dark)', content: '#151b18'}}
  ],
```
and inside `themeConfig`:
```js
    image: 'img/social-card.png',
    metadata: [
      {property: 'og:image:alt', content: 'Freyja: Rust agents. Your choice of provider.'},
      {name: 'twitter:image:alt', content: 'Freyja: Rust agents. Your choice of provider.'}
    ],
    colorMode: {defaultMode: 'light', respectPrefersColorScheme: true},
    navbar: {
      title: 'freyja',
      logo: {
        alt: '',
        src: 'img/logo-mark.svg',
        srcDark: 'img/logo-mark-dark.svg',
        width: 28,
        height: 28
      },
      hideOnScroll: false,
      items: [
        {to: '/docs/introduction', label: 'Guide', position: 'left'},
        {to: '/docs/providers', label: 'Providers', position: 'left'},
        {to: '/docs/reference/client', label: 'Reference', position: 'left'},
        {to: '/blog', label: 'Blog', position: 'left'},
        {href: 'https://github.com/rizukirr/freyja', label: 'GitHub', position: 'right'}
      ]
    },
    footer: {
      style: 'light',
      logo: {
        alt: 'Freyja',
        src: 'img/logo-mark.svg',
        srcDark: 'img/logo-mark-dark.svg',
        href: '/',
        width: 28,
        height: 28
      },
      links: [
        {title: 'Read', items: [
          {label: 'Getting started', to: '/docs/getting-started'},
          {label: 'Building an agent', to: '/docs/building-an-agent'},
          {label: 'Field notes', to: '/blog'}
        ]},
        {title: 'Build', items: [
          {label: 'Rust API', href: 'https://docs.rs/freyja'},
          {label: 'Source code', href: 'https://github.com/rizukirr/freyja'},
          {label: 'crates.io', href: 'https://crates.io/crates/freyja'}
        ]}
      ],
      copyright: 'Freyja is open source, under the MIT license.'
    },
```

- [ ] Step 2: Update `src/css/custom.css` lines 24-39 to align the navbar and footer brand marks cleanly without overriding `ThemedComponent` `display` toggling:
```css
.navbar { padding-inline: max(var(--gutter), calc((100% - var(--container)) / 2 + var(--gutter))); border-bottom: 1px solid var(--color-rule); }
.navbar__brand { display: inline-flex; align-items: center; gap: 0.6rem; margin-right: var(--space-2xl); }
.navbar__logo { display: inline-flex; align-items: center; height: 28px; margin-right: 0; }
.navbar__logo img { width: 28px; height: 28px; }
.navbar__title { font-family: var(--font-display); font-size: 2rem; font-weight: 600; letter-spacing: -0.06em; line-height: 1; }
.navbar__link { font-size: 0.9375rem; font-weight: 400; color: var(--color-muted); padding-inline: var(--space-md); }
.navbar__link:hover, .navbar__link--active { color: var(--color-accent); }
.navbar__items--right { gap: var(--space-md); }
.navbar-sidebar { background: var(--color-paper); }
.navbar-sidebar__brand { box-shadow: none; border-bottom: 1px solid var(--color-rule); }
.navbar-sidebar__back { font-weight: 500; }
.footer { padding-block: 3.5rem var(--space-xl); border-top: 1px solid var(--color-rule); }
.footer__links { max-width: 55rem; margin-bottom: 2.5rem; }
.footer__title { font-size: 1rem; font-weight: 500; color: var(--color-ink); }
.footer__item { margin-bottom: 0.35rem; }
.footer__link-item { font-size: 0.9375rem; }
.footer__bottom { text-align: left; }
.footer__logo { margin: 0; width: 28px; height: 28px; }
.footer__copyright { text-align: left; color: var(--color-muted); font-size: var(--text-sm); }
```

- [ ] Step 3: Update `README.md` under `## Design files` (lines 71-75) to document the brand asset suite in `static/img/` and `npm run build:brand`:
```markdown
## Design files

`src/css/tokens.css` defines the palette, type, spacing, and Docusaurus theme mappings. `src/css/custom.css` styles the homepage and reading experience. `src/pages/index.js` contains the homepage.

Brand assets live in `static/img/`: `logo-mark.svg`, `logo-mark-dark.svg`, `logo-wordmark.svg`, `logo-wordmark-dark.svg`, `favicon.svg`, `apple-touch-icon.png`, `social-card.svg`, and `social-card.png`. Run `npm run build:brand` to regenerate the PNG exports from the SVG masters with the bundled IBM Plex fonts.

The documentation and website source are available under the MIT license. The bundled font packages include their own font licenses.
```

- [ ] Step 4: Run `npm run build`
- [ ] Step 5: Run `node -e "import('node:fs').then(fs => { const html = fs.readFileSync('build/index.html', 'utf8'); for (const pattern of [/rel=\"apple-touch-icon\"[^>]*img\/apple-touch-icon\.png/, /property=\"og:image\"[^>]*img\/social-card\.png/, /name=\"theme-color\"[^>]*#245b45/, /name=\"theme-color\"[^>]*#151b18/, /img\/logo-mark\.svg/, /img\/logo-mark-dark\.svg/, /class=\"[^\"]*footer__logo/]) { if (!pattern.test(html)) throw new Error('Missing ' + pattern); } console.log('HTML_OK'); })"`
- [ ] Step 6: Commit

### Task 4: Add unit tests and headless browser checks for brand identity → verify: npm test exits 0, npm run build exits 0, and npm run test:browser against the served production build exits 0

**Blocked by:** Task 3

**Files:**
- Create: `test/brand-identity.test.mjs`
- Modify: `scripts/check-browser.mjs:40-92,181-209`

- [ ] Step 1: Write `test/brand-identity.test.mjs`:
```js
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFile} from 'node:fs/promises'
import {optimize} from 'svgo'
import config from '../docusaurus.config.js'

const imgDir = new URL('../static/img/', import.meta.url)

const BRAND_SVGS = [
  {name: 'logo-mark.svg', colors: ['#245b45', '#8b571e']},
  {name: 'logo-mark-dark.svg', colors: ['#96c9a9', '#e6b76f']},
  {name: 'logo-wordmark.svg', colors: ['#245b45', '#8b571e', '#202722']},
  {name: 'logo-wordmark-dark.svg', colors: ['#96c9a9', '#e6b76f', '#e8ede7']},
  {name: 'favicon.svg', colors: ['#245b45', '#f8f6f0', '#e6b76f']},
  {name: 'social-card.svg', colors: ['#f8f6f0', '#efeee6', '#cdd3c7', '#245b45', '#8b571e', '#202722']}
]

const BRAND_PNGS = [
  {name: 'apple-touch-icon.png', width: 180, height: 180},
  {name: 'social-card.png', width: 1200, height: 630}
]

test('all brand SVGs are valid standalone vectors using the site palette', async () => {
  for (const asset of BRAND_SVGS) {
    const content = await readFile(new URL(asset.name, imgDir), 'utf8')
    assert.match(content, /^<svg\b[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, `${asset.name}: missing svg root or xmlns`)
    assert.match(content, /<\/svg>\s*$/, `${asset.name}: missing closing svg tag`)
    assert.match(content, /viewBox="0 0 \d+ \d+"/, `${asset.name}: must declare numeric viewBox`)
    assert.doesNotMatch(content, /<defs\b/, `${asset.name}: must not use <defs>`)
    assert.doesNotMatch(content, /\bid="/, `${asset.name}: must not use id attributes`)
    assert.doesNotMatch(content, /<script\b/i, `${asset.name}: must not contain script elements`)
    for (const color of asset.colors) {
      assert.ok(content.toLowerCase().includes(color), `${asset.name}: expected palette color ${color}`)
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
  assert.equal(config.favicon, 'img/favicon.svg')
  assert.equal(config.themeConfig.image, 'img/social-card.png')
  assert.equal(config.themeConfig.navbar.logo.src, 'img/logo-mark.svg')
  assert.equal(config.themeConfig.navbar.logo.srcDark, 'img/logo-mark-dark.svg')
  assert.equal(config.themeConfig.navbar.logo.alt, '')
  assert.equal(config.themeConfig.footer.logo.src, 'img/logo-mark.svg')
  assert.equal(config.themeConfig.footer.logo.srcDark, 'img/logo-mark-dark.svg')
  assert.equal(config.themeConfig.footer.logo.alt, 'Freyja')
  const headTags = config.headTags || []
  assert.ok(headTags.some(tag => tag.tagName === 'link' && tag.attributes?.rel === 'apple-touch-icon' && tag.attributes?.href?.endsWith('img/apple-touch-icon.png')))
  assert.ok(headTags.some(tag => tag.tagName === 'meta' && tag.attributes?.name === 'theme-color' && tag.attributes?.content === '#245b45'))
  assert.ok(headTags.some(tag => tag.tagName === 'meta' && tag.attributes?.name === 'theme-color' && tag.attributes?.content === '#151b18'))
  const metadata = config.themeConfig.metadata || []
  assert.ok(metadata.some(entry => entry.property === 'og:image:alt' && entry.content.length > 0))
  assert.ok(metadata.some(entry => entry.name === 'twitter:image:alt' && entry.content.length > 0))
})
```

- [ ] Step 2: Update `scripts/check-browser.mjs` to assert brand identity in light mode, dark mode, head metadata, and JavaScript-disabled HTML.

Insert after line 82 (`console.log('PASS: light and dark documentation/blog canvases, surfaces, and accents use the shared tokens after scrolling.')`):
```js
  for (const theme of ['light', 'dark']) {
    await page.evaluate(value => localStorage.setItem('theme', value), theme)
    await page.goto(base, {waitUntil: 'networkidle0'})
    const expectedSuffix = theme === 'dark' ? 'img/logo-mark-dark.svg' : 'img/logo-mark.svg'
    const brand = await page.evaluate(() => {
      const inspectVisible = selector =>
        [...document.querySelectorAll(selector)]
          .filter(img => getComputedStyle(img).display !== 'none')
          .map(img => ({
            src: img.getAttribute('src') || '',
            complete: img.complete,
            naturalWidth: img.naturalWidth
          }))
      return {
        navbarLogos: inspectVisible('.navbar__logo img'),
        footerLogos: inspectVisible('.footer__logo'),
        favicon: document.querySelector('link[rel="icon"]')?.getAttribute('href') || '',
        touchIcon: document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href') || '',
        ogImage: document.querySelector('meta[property="og:image"]')?.getAttribute('content') || '',
        themeColors: [...document.querySelectorAll('meta[name="theme-color"]')].map(node => node.getAttribute('content') || '')
      }
    })
    assert.equal(brand.navbarLogos.length, 1, `${theme}: expected 1 visible navbar logo`)
    assert.equal(brand.footerLogos.length, 1, `${theme}: expected 1 visible footer logo`)
    assert.ok(brand.navbarLogos[0].src.endsWith(expectedSuffix), `${theme}: navbar logo src mismatch (${brand.navbarLogos[0].src})`)
    assert.ok(brand.footerLogos[0].src.endsWith(expectedSuffix), `${theme}: footer logo src mismatch (${brand.footerLogos[0].src})`)
    assert.ok(brand.navbarLogos[0].complete && brand.navbarLogos[0].naturalWidth > 0, `${theme}: broken navbar logo image`)
    assert.ok(brand.footerLogos[0].complete && brand.footerLogos[0].naturalWidth > 0, `${theme}: broken footer logo image`)
    assert.ok(brand.favicon.endsWith('img/favicon.svg'), `unexpected favicon href: ${brand.favicon}`)
    assert.ok(brand.touchIcon.endsWith('img/apple-touch-icon.png'), `unexpected apple-touch-icon href: ${brand.touchIcon}`)
    assert.ok(brand.ogImage.endsWith('img/social-card.png'), `unexpected og:image content: ${brand.ogImage}`)
    assert.ok(brand.themeColors.includes('#245b45') && brand.themeColors.includes('#151b18'), `missing light/dark theme-color tags`)
  }
  console.log('PASS: navbar and footer brand logos swap cleanly across light and dark modes with valid head metadata.')
```

And inside the `noScript` block, after line 187 (`assert.ok(await noScript.$('a[href$="/docs/getting-started"]') || ...)`):
```js
  const noScriptLogos = await noScript.evaluate(() => ({
    navbar: [...document.querySelectorAll('.navbar__logo img')].some(img => img.complete && img.naturalWidth > 0),
    footer: [...document.querySelectorAll('.footer__logo')].some(img => img.complete && img.naturalWidth > 0)
  }))
  assert.equal(noScriptLogos.navbar, true, 'no-JS: navbar logo must load')
  assert.equal(noScriptLogos.footer, true, 'no-JS: footer logo must load')
```

- [ ] Step 3: Run `npm test`
- [ ] Step 4: Run `npm run build`
- [ ] Step 5: Serve the production build on a free local port (e.g. `4174`) and run `TEST_URL=http://127.0.0.1:4174/freyja-web/ npm run test:browser` (stopping the server afterward)
- [ ] Step 6: Commit
