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
