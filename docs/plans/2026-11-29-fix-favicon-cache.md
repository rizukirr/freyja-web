# fix favicon-cache: implementation plan

**Spec:** docs/specs/2026-11-29-fix-favicon-cache-design.md
**Goal:** Serve the new Freyja tab icon from a distinct `.svg` filename (`img/freyja-favicon.svg`) so browsers drop the cached legacy `/img/favicon.svg` without triggering `docusaurus serve` trailing-slash redirects.
**Architecture:** Add `static/img/freyja-favicon.svg` alongside `static/img/favicon.svg`, point `docusaurus.config.js` `favicon` to `img/freyja-favicon.svg`, document it in `README.md`, and guard the filename, no-query-string rule, HTTP 200 `image/svg+xml` response, and Fehu-wing SVG body in `test/brand-identity.test.mjs` and `scripts/check-browser.mjs`.

## Global constraints
- No interface change.
- No behaviour change other than serving the new Freyja favicon from a distinct `.svg` path without query strings so returning browsers invalidate the cached legacy `/img/favicon.svg`.

### Task 1: Serve the new Freyja favicon from a distinct SVG path with guard checks → verify: npm test exits 0, npm run build exits 0, and npm run test:browser against the served production build exits 0

**Blocked by:** none

**Files:**
- Create: `static/img/freyja-favicon.svg`
- Modify: `docusaurus.config.js:42`
- Modify: `README.md:75`
- Modify: `test/brand-identity.test.mjs:9-16,49-65`
- Modify: `scripts/check-browser.mjs:84-118`

- [x] Step 1: Update `test/brand-identity.test.mjs` lines 9-16 and 49-65 to add the guard assertions first:
```js
const BRAND_SVGS = [
  {name: 'logo-mark.svg', colors: ['#245b45', '#8b571e']},
  {name: 'logo-mark-dark.svg', colors: ['#96c9a9', '#e6b76f']},
  {name: 'logo-wordmark.svg', colors: ['#245b45', '#8b571e', '#202722']},
  {name: 'logo-wordmark-dark.svg', colors: ['#96c9a9', '#e6b76f', '#e8ede7']},
  {name: 'favicon.svg', colors: ['#245b45', '#f8f6f0', '#e6b76f']},
  {name: 'freyja-favicon.svg', colors: ['#245b45', '#f8f6f0', '#e6b76f']},
  {name: 'social-card.svg', colors: ['#f8f6f0', '#efeee6', '#cdd3c7', '#245b45', '#8b571e', '#202722']}
]
```
and in the config wiring test:
```js
test('docusaurus.config.js wires every visual identity asset', () => {
  assert.equal(config.favicon, 'img/freyja-favicon.svg')
  assert.notEqual(config.favicon, 'img/favicon.svg')
  assert.match(config.favicon, /^img\/[a-z0-9-]+\.svg$/)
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

- [x] Step 2: Run `npm test` and observe that the new guard test fails before the fix (non-zero exit status).

- [x] Step 3: Create `static/img/freyja-favicon.svg`:
```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Freyja">
  <rect width="64" height="64" rx="14" fill="#245b45"/>
  <path d="M12 10H22V25L52 10V19L22 34V41L46 29V38L22 50V54H12Z" fill="#f8f6f0"/>
  <path d="M46 42L52 48L46 54L40 48Z" fill="#e6b76f"/>
</svg>
```

- [x] Step 4: Update `docusaurus.config.js` line 42 from `favicon: 'img/favicon.svg',` to:
```js
  favicon: 'img/freyja-favicon.svg',
```

- [x] Step 5: Update `README.md` line 75 to include `freyja-favicon.svg`:
```markdown
Brand assets live in `static/img/`: `logo-mark.svg`, `logo-mark-dark.svg`, `logo-wordmark.svg`, `logo-wordmark-dark.svg`, `favicon.svg`, `freyja-favicon.svg`, `apple-touch-icon.png`, `social-card.svg`, and `social-card.png`. Run `npm run build:brand` to regenerate the PNG exports from the SVG masters with the bundled IBM Plex fonts.
```

- [x] Step 6: Update `scripts/check-browser.mjs` lines 112-116 so it asserts `img/freyja-favicon.svg` and fetches the served favicon URL directly (verifying HTTP 200, `image/svg+xml`, and the Fehu-wing path `M12 10H22V25`):
```js
    assert.ok(brand.favicon.endsWith('img/freyja-favicon.svg'), `unexpected favicon href: ${brand.favicon}`)
    const faviconRes = await fetch(new URL(brand.favicon, base))
    assert.equal(faviconRes.status, 200, `favicon fetch failed: ${faviconRes.status}`)
    assert.match(faviconRes.headers.get('content-type') || '', /image\/svg\+xml/)
    const faviconBody = await faviconRes.text()
    assert.match(faviconBody, /M12 10H22V25/, 'served favicon must contain the Fehu-wing emblem path')
    assert.ok(brand.touchIcon.endsWith('img/apple-touch-icon.png'), `unexpected apple-touch-icon href: ${brand.touchIcon}`)
    assert.ok(brand.ogImage.endsWith('img/social-card.png'), `unexpected og:image content: ${brand.ogImage}`)
    assert.ok(brand.themeColors.includes('#245b45') && brand.themeColors.includes('#151b18'), `missing light/dark theme-color tags`)
```

- [x] Step 7: Run `npm test`
- [x] Step 8: Run `npm run build`
- [x] Step 9: Serve the production build on a free local port (e.g. `4175`) and run `TEST_URL=http://127.0.0.1:4175/freyja-web/ npm run test:browser` (stopping the server afterward)
- [x] Step 10: Commit
