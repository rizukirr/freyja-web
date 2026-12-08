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
    assert.doesNotMatch(content, /<defs\b/, `${asset.name}: must not use <defs>`)
    assert.doesNotMatch(content, /\bid="/, `${asset.name}: must not use id attributes`)
    assert.doesNotMatch(content, /<text\b/i, `${asset.name}: must outline text as vector paths`)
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
