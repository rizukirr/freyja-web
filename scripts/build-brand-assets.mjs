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
  <rect width="180" height="180" fill="#22272e"/>
  <g transform="translate(22.5 22.5) scale(0.28125)">
    <path d="M240 24L289 160L240 456L191 160Z" fill="#f2aa40"/>
    <path d="M32 108L174 209L187 262L88 187L124 266L165 292Q208 374 238 454Q164 364 84 268Z" fill="#f2aa40"/>
    <path d="M448 108L306 209L293 262L392 187L356 266L315 292Q272 374 242 454Q316 364 396 268Z" fill="#f2aa40"/>
    <path d="M133 231L171 257L143 257Z" fill="#f2aa40"/>
    <path d="M347 231L309 257L337 257Z" fill="#f2aa40"/>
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
