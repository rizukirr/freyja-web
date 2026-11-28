import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import puppeteer from 'puppeteer-core'

const base = process.env.TEST_URL || 'http://127.0.0.1:4173/freyja-web/'
const executablePath = [process.env.CHROME_PATH, '/usr/bin/chromium', '/usr/bin/google-chrome', '/opt/brave-bin/brave'].find(path => path && existsSync(path))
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

  for (const route of ['docs/getting-started/', 'docs/providers/', 'docs/reference/client/', 'blog/', 'blog/freyja-0-5/', 'blog/dialects-and-endpoints/']) {
    const response = await page.goto(new URL(route, base).href, {waitUntil: 'networkidle0'})
    assert.equal(response.status(), 200, route)
    assert.ok(await page.$('main h1, main h2'), `Missing content at ${route}`)
    assert.equal(await page.$eval('main', element => element.innerText.includes('Page Not Found')), false, route)
  }
  console.log('PASS: guide, providers, reference, blog index, and both articles render.')

  await page.setViewport({width: 375, height: 812})
  for (const route of ['', 'docs/getting-started/', 'blog/']) {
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
  await noScript.setJavaScriptEnabled(false)
  await noScript.goto(base, {waitUntil: 'networkidle0'})
  assert.ok(await noScript.$('h1'), 'The hero must exist without scripting.')
  assert.match(await noScript.$eval('#provider-code', element => element.innerText), /EndpointPreset::OpenAi/)
  assert.ok(await noScript.$('a[href$="/docs/getting-started"]') || await noScript.$('a[href$="/docs/getting-started/"]'))
  assert.deepEqual(errors, [])
  console.log('PASS: homepage content and documentation links work without JavaScript. No page errors.')
} finally {
  await browser.close()
}
