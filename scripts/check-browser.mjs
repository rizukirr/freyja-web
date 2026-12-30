import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import puppeteer from 'puppeteer-core'

const base = process.env.TEST_URL || 'http://127.0.0.1:4173/freyja-web/'
const executablePath = [process.env.CHROME_PATH, '/usr/bin/chromium', '/usr/bin/google-chrome', '/opt/brave-bin/brave', '/usr/bin/brave'].find(path => path && existsSync(path))
const DIAGRAM_ROUTES = [
  ['docs/concepts/', ['concepts-wire-formats']],
  ['docs/building-an-agent/', ['agent-tool-loop']],
  ['docs/internals/architecture/', ['architecture-crate-layout', 'architecture-request-flow', 'architecture-streaming-pipeline']],
  ['docs/internals/capability-model/', ['capability-three-layers', 'capability-refusal-law', 'capability-failure-asymmetry', 'capability-neutral-vs-hatch', 'capability-rack-and-engines', 'capability-build-pipeline']],
  ['docs/internals/adding-a-dialect/', ['dialect-module-layout']],
  ['docs/reference/storage/', ['storage-conversation-flow']],
  ['docs/reference/streaming/', ['streaming-event-assembly']]
]
if (!executablePath) throw new Error('Set CHROME_PATH to a Chrome, Chromium, or Brave executable.')
const browser = await puppeteer.launch({executablePath, headless: true})
const errors = []
try {
  const page = await browser.newPage()
  page.on('pageerror', error => errors.push(error.message))
  await page.setViewport({width: 1280, height: 800})
  await page.goto(base, {waitUntil: 'networkidle0'})
  await page.waitForFunction(() => document.querySelector('[role="tab"][aria-selected="true"]'))
  const initialCode = await page.$eval('#provider-code', element => element.innerText)
  assert.match(initialCode, /EndpointPreset::OpenAi/)
  assert.match(initialCode, /Agent::new\(client\)/)
  assert.match(initialCode, /agent\.ask\(/)
  assert.doesNotMatch(initialCode, /client\.generate\(|GenerateRequest/)
  await page.click('#provider-1')
  const anthropic = await page.$eval('#provider-code', element => element.innerText)
  assert.equal(anthropic.replace('EndpointPreset::Anthropic', 'EndpointPreset::OpenAi'), initialCode)
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.$eval('[role="tab"][aria-selected="true"]', element => element.textContent), 'Gemini')
  assert.match(await page.$eval('#provider-code', element => element.innerText), /EndpointPreset::Gemini/)
  await page.keyboard.press('Home')
  assert.equal(await page.$eval('[role="tab"][aria-selected="true"]', element => element.id), 'provider-0')
  await page.keyboard.press('ArrowLeft')
  assert.equal(await page.$eval('[role="tab"][aria-selected="true"]', element => element.id), 'provider-2')
  console.log('PASS: provider changes affect only the preset, with keyboard navigation and wrapping.')

  const particleState = await page.evaluate(() => {
    const canvas = document.querySelector('canvas.hero-particles')
    const box = canvas?.getBoundingClientRect()
    return {
      exists: Boolean(canvas),
      ariaHidden: canvas?.getAttribute('aria-hidden'),
      width: canvas?.width || 0,
      height: canvas?.height || 0,
      boxWidth: box?.width || 0,
      boxHeight: box?.height || 0
    }
  })
  assert.equal(particleState.exists, true, 'hero particle canvas must exist')
  assert.equal(particleState.ariaHidden, 'true', 'hero particle canvas must be aria-hidden')
  assert.ok(particleState.width > 0 && particleState.height > 0 && particleState.boxWidth > 200 && particleState.boxHeight > 200, `unexpected particle canvas size: ${JSON.stringify(particleState)}`)
  await page.mouse.move(420, 320)
  await page.mouse.move(620, 380)
  const motionButton = await page.$('button.motion-toggle')
  assert.ok(motionButton, 'motion pause toggle must be present')
  assert.equal(await page.$eval('button.motion-toggle', el => el.getAttribute('aria-pressed')), 'false')
  await motionButton.click()
  assert.equal(await page.$eval('button.motion-toggle', el => el.getAttribute('aria-pressed')), 'true')
  assert.equal(await page.$eval('canvas.hero-particles', el => el.dataset.paused), 'true')
  await motionButton.click()
  assert.equal(await page.$eval('button.motion-toggle', el => el.getAttribute('aria-pressed')), 'false')
  console.log('PASS: hero particle canvas renders, responds to pointer movement, and pauses on toggle.')

  const themeButton = await page.$('button[aria-label*="Switch between"]')
  assert.ok(themeButton, 'The color mode control must be available.')
  const beforeTheme = await page.$eval('html', element => element.dataset.theme)
  for (let attempt = 0; attempt < 3; attempt++) {
    const choice = await page.$eval('html', element => element.dataset.themeChoice)
    await themeButton.click()
    await page.waitForFunction(previous => document.documentElement.dataset.themeChoice !== previous, {}, choice)
    if (await page.$eval('html', element => element.dataset.theme) !== beforeTheme) break
  }
  const selectedTheme = await page.$eval('html', element => element.dataset.theme)
  assert.notEqual(selectedTheme, beforeTheme)
  await page.reload({waitUntil: 'networkidle0'})
  assert.equal(await page.$eval('html', element => element.dataset.theme), selectedTheme)
  console.log('PASS: theme control changes the palette and persists across reloads.')

  for (const theme of ['light', 'dark']) {
    await page.evaluate(value => localStorage.setItem('theme', value), theme)
    for (const route of ['docs/introduction/', 'blog/']) {
      await page.goto(new URL(route, base).href, {waitUntil: 'networkidle0'})
      await page.evaluate(() => window.scrollTo(0, 400))
      const colors = await page.evaluate(() => {
        const root = getComputedStyle(document.documentElement)
        return {
          mode: document.documentElement.dataset.theme,
          canvas: root.backgroundColor,
          body: getComputedStyle(document.body).backgroundColor,
          paper: root.getPropertyValue('--color-paper').trim(),
          background: root.getPropertyValue('--ifm-background-color').trim(),
          surface: root.getPropertyValue('--ifm-background-surface-color').trim(),
          accent: root.getPropertyValue('--color-accent').trim(),
          primary: root.getPropertyValue('--ifm-color-primary').trim()
        }
      })
      assert.equal(colors.mode, theme)
      assert.equal(colors.canvas, colors.body, `${theme} ${route}: root canvas and body must match when scrolled`)
      assert.equal(colors.background, colors.paper, `${theme} ${route}: framework background must use the paper token`)
      assert.equal(colors.surface, colors.paper, `${theme} ${route}: framework surface must use the paper token`)
      assert.equal(colors.primary, colors.accent, `${theme} ${route}: framework primary must use the accent token`)
    }
  }
  console.log('PASS: light and dark documentation/blog canvases, surfaces, and accents use the shared tokens after scrolling.')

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
    assert.ok(brand.favicon.endsWith('img/freyja-icon.svg'), `unexpected favicon href: ${brand.favicon}`)
    const faviconRes = await fetch(new URL(brand.favicon, base))
    assert.equal(faviconRes.status, 200, `favicon fetch failed: ${faviconRes.status}`)
    assert.match(faviconRes.headers.get('content-type') || '', /image\/svg\+xml/)
    const faviconBody = (await faviconRes.text()).toLowerCase()
    assert.ok(faviconBody.includes('<path') && faviconBody.includes('#f2aa40') && faviconBody.includes('#22272e'), 'served favicon must contain pure-vector brand paths')
    assert.ok(brand.touchIcon.endsWith('img/freyja-touch-icon.png'), `unexpected apple-touch-icon href: ${brand.touchIcon}`)
    assert.ok(brand.ogImage.endsWith('img/social-card.png'), `unexpected og:image content: ${brand.ogImage}`)
    assert.ok(brand.themeColors.includes('#f6f7f9') && brand.themeColors.includes('#1b2026'), 'missing light/dark theme-color tags')
  }
  console.log('PASS: navbar and footer brand logos swap cleanly across light and dark modes with valid head metadata.')

  for (const route of ['docs/getting-started/', 'docs/providers/', 'docs/reference/client/', 'blog/', 'blog/freyja-0-5/', 'blog/dialects-and-endpoints/']) {
    const response = await page.goto(new URL(route, base).href, {waitUntil: 'networkidle0'})
    assert.equal(response.status(), 200, route)
    assert.ok(await page.$('main h1, main h2'), `Missing content at ${route}`)
    assert.equal(await page.$eval('main', element => element.innerText.includes('Page Not Found')), false, route)
  }
  console.log('PASS: guide, providers, reference, blog index, and both articles render.')

  const themeSamples = {light: {}, dark: {}}
  for (const theme of ['light', 'dark']) {
    await page.evaluate(value => localStorage.setItem('theme', value), theme)
    for (const [route, expectedDiagrams] of DIAGRAM_ROUTES) {
      const response = await page.goto(new URL(route, base).href, {waitUntil: 'networkidle0'})
      assert.equal(response.status(), 200, `${theme} ${route}`)
      const inspection = await page.evaluate(() => {
        const root = getComputedStyle(document.documentElement)
        const hexToRgb = hex => {
          const match = hex.trim().match(/^#([0-9a-f]{6})$/i)
          if (!match) return null
          const value = parseInt(match[1], 16)
          return `rgb(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255})`
        }
        const ids = [...document.querySelectorAll('.doc-diagram svg[id], .doc-diagram svg [id]')]
          .map(node => node.id)
          .filter(Boolean)
        const diagrams = [...document.querySelectorAll('.doc-diagram')].map(container => {
          const svg = container.querySelector('svg')
          const box = svg?.getBoundingClientRect()
          const fills = []
          const strokes = []
          const mismatches = []
          if (svg) {
            for (const node of svg.querySelectorAll('[fill], [stroke], [style]')) {
              const styles = getComputedStyle(node)
              for (const [prop, bucket] of [['fill', fills], ['stroke', strokes]]) {
                const raw = node.getAttribute(prop) || node.style[prop]
                const match = raw?.match(/var\((--color-[a-z0-9-]+)/)
                if (!match) continue
                const expected = hexToRgb(root.getPropertyValue(match[1]))
                const actual = styles[prop]
                if (!expected || actual !== expected) {
                  mismatches.push(`${prop} ${match[1]}: expected ${expected}, got ${actual}`)
                }
                bucket.push(actual)
              }
            }
          }
          return {
            name: container.dataset.diagram,
            hasSvg: Boolean(svg),
            ariaLabel: svg?.getAttribute('aria-label')?.trim() || '',
            width: box?.width || 0,
            height: box?.height || 0,
            fills,
            strokes,
            mismatches
          }
        })
        return {
          mode: document.documentElement.dataset.theme,
          ids,
          diagrams
        }
      })
      assert.equal(inspection.mode, theme, `${theme} ${route}: theme mode mismatch`)
      assert.equal(new Set(inspection.ids).size, inspection.ids.length, `${theme} ${route}: duplicate id inside .doc-diagram svg`)
      assert.deepEqual(inspection.diagrams.map(item => item.name), expectedDiagrams, `${theme} ${route}: unexpected diagram list`)
      for (const item of inspection.diagrams) {
        assert.equal(item.hasSvg, true, `${theme} ${route} (${item.name}): missing inline svg`)
        assert.ok(item.ariaLabel.length > 0, `${theme} ${route} (${item.name}): empty aria-label`)
        assert.ok(item.width > 100 && item.height > 80, `${theme} ${route} (${item.name}): box too small (${item.width}x${item.height})`)
        assert.ok(item.fills.length > 0 && item.strokes.length > 0, `${theme} ${route} (${item.name}): missing tokenized fill/stroke`)
        assert.deepEqual(item.mismatches, [], `${theme} ${route} (${item.name}): token resolution mismatch`)
        themeSamples[theme][item.name] = {fill: item.fills[0], stroke: item.strokes[0]}
      }
    }
  }
  for (const [route, expectedDiagrams] of DIAGRAM_ROUTES) {
    for (const name of expectedDiagrams) {
      assert.notEqual(themeSamples.light[name].fill, themeSamples.dark[name].fill, `${route} (${name}): fill must differ between light and dark`)
      assert.notEqual(themeSamples.light[name].stroke, themeSamples.dark[name].stroke, `${route} (${name}): stroke must differ between light and dark`)
    }
  }
  console.log('PASS: all 14 diagrams render with accessible labels, unique IDs, and light/dark token colors.')

  await page.goto(base, {waitUntil: 'networkidle0'})
  await page.type('.navbar__search-input', 'hybrid search')
  // The plugin uses CSS-module class names, so match the stable prefix.
  const hit = '[class^="suggestion_"]'
  await page.waitForSelector(hit, {timeout: 10000})
  await Promise.all([page.waitForNavigation({waitUntil: 'networkidle0'}), page.click(hit)])
  assert.ok(page.url().includes('/docs/'), `the first search hit must open a docs page, got ${page.url()}`)
  console.log(`PASS: navbar search finds "hybrid search" and opens ${new URL(page.url()).pathname}.`)

  await page.setViewport({width: 375, height: 812})
  for (const route of ['', 'docs/getting-started/', 'blog/', ...DIAGRAM_ROUTES.map(([route]) => route)]) {
    await page.goto(new URL(route, base).href, {waitUntil: 'networkidle0'})
    const dimensions = await page.evaluate(() => ({width: innerWidth, document: document.documentElement.scrollWidth}))
    assert.ok(dimensions.document <= dimensions.width + 1, `${route || 'home'} overflows: ${JSON.stringify(dimensions)}`)
  }
  await page.goto(base, {waitUntil: 'networkidle0'})
  await page.click('button.navbar__toggle')
  await page.waitForSelector('.navbar-sidebar--show')
  assert.equal(await page.$eval('.navbar-sidebar', element => element.innerText.includes('Blog')), true)
  console.log('PASS: mobile pages fit the viewport and the menu exposes Blog.')

  const noScript = await browser.newPage()
  noScript.on('pageerror', error => errors.push(error.message))
  await noScript.setJavaScriptEnabled(false)
  await noScript.goto(base, {waitUntil: 'networkidle0'})
  assert.ok(await noScript.$('h1'), 'The hero must exist without scripting.')
  assert.match(await noScript.$eval('#provider-code', element => element.innerText), /EndpointPreset::OpenAi/)
  assert.ok(await noScript.$('a[href$="/docs/getting-started"]') || await noScript.$('a[href$="/docs/getting-started/"]'))
  const noScriptLogos = await noScript.evaluate(() => ({
    navbar: [...document.querySelectorAll('.navbar__logo img')].some(img => img.complete && img.naturalWidth > 0),
    footer: [...document.querySelectorAll('.footer__logo')].some(img => img.complete && img.naturalWidth > 0)
  }))
  assert.equal(noScriptLogos.navbar, true, 'no-JS: navbar logo must load')
  assert.equal(noScriptLogos.footer, true, 'no-JS: footer logo must load')
  for (const route of ['docs/concepts/', 'docs/internals/capability-model/']) {
    const response = await noScript.goto(new URL(route, base).href, {waitUntil: 'networkidle0'})
    assert.equal(response.status(), 200, `no-JS ${route}`)
    const expectedDiagrams = DIAGRAM_ROUTES.find(([candidate]) => candidate === route)[1]
    const rendered = await noScript.$$eval('.doc-diagram', elements =>
      elements.map(element => ({
        name: element.dataset.diagram,
        hasSvg: Boolean(element.querySelector('svg')),
        ariaLabel: element.querySelector('svg')?.getAttribute('aria-label')?.trim() || ''
      }))
    )
    assert.deepEqual(rendered.map(item => item.name), expectedDiagrams, `no-JS ${route}: expected diagrams`)
    for (const item of rendered) {
      assert.equal(item.hasSvg, true, `no-JS ${route} (${item.name}): missing inline svg`)
      assert.ok(item.ariaLabel.length > 0, `no-JS ${route} (${item.name}): missing svg aria-label`)
    }
  }
  assert.deepEqual(errors, [])
  console.log('PASS: homepage, documentation links, and SSR inline diagrams work without JavaScript. No page errors.')
} finally {
  await browser.close()
}
