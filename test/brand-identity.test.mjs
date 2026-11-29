import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFile} from 'node:fs/promises'
import {optimize} from 'svgo'
import config from '../docusaurus.config.js'

const imgDir = new URL('../static/img/', import.meta.url)

const BRAND_SVGS = [
  {name: 'logo-mark.svg', colors: ['#22272e', '#f2aa40']},
  {name: 'logo-mark-dark.svg', colors: ['#f2aa40']},
  {name: 'logo-wordmark.svg', colors: ['#22272e', '#f2aa40', '#1e242b']},
  {name: 'logo-wordmark-dark.svg', colors: ['#f2aa40', '#eef1f5']},
  {name: 'favicon.svg', colors: ['#22272e', '#f2aa40']},
  {name: 'freyja-favicon.svg', colors: ['#22272e', '#f2aa40']},
  {name: 'social-card.svg', colors: ['#1b2026', '#22272e', '#3c4654', '#f2aa40', '#eef1f5']}
]

const BRAND_PNGS = [
  {name: 'apple-touch-icon.png', width: 180, height: 180},
  {name: 'social-card.png', width: 1200, height: 630}
]

test('all brand SVGs are valid standalone vectors using the Freya brand palette', async () => {
  for (const asset of BRAND_SVGS) {
    const content = await readFile(new URL(asset.name, imgDir), 'utf8')
    assert.match(content, /^<svg\b[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, `${asset.name}: missing svg root or xmlns`)
    assert.match(content, /<\/svg>\s*$/, `${asset.name}: missing closing svg tag`)
    assert.match(content, /viewBox="0 0 \d+ \d+"/, `${asset.name}: must declare numeric viewBox`)
    assert.doesNotMatch(content, /<defs\b/, `${asset.name}: must not use <defs>`)
    assert.doesNotMatch(content, /\bid="/, `${asset.name}: must not use id attributes`)
    assert.doesNotMatch(content, /<script\b/i, `${asset.name}: must not contain script elements`)
    assert.match(content, /M240 24L289 160L240 456L191 160Z/, `${asset.name}: missing original Freya center crest path`)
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
  assert.ok(headTags.some(tag => tag.tagName === 'meta' && tag.attributes?.name === 'theme-color' && tag.attributes?.content === '#f6f7f9'))
  assert.ok(headTags.some(tag => tag.tagName === 'meta' && tag.attributes?.name === 'theme-color' && tag.attributes?.content === '#1b2026'))
  const metadata = config.themeConfig.metadata || []
  assert.ok(metadata.some(entry => entry.property === 'og:image:alt' && entry.content.length > 0))
  assert.ok(metadata.some(entry => entry.name === 'twitter:image:alt' && entry.content.length > 0))
})
