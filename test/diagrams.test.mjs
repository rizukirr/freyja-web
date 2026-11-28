import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readdir, readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {optimize} from 'svgo'

const diagramsDir = new URL('../static/img/diagrams/', import.meta.url)

test('all diagram SVGs are well-formed, tokenized, responsive, and free of colliding IDs', async () => {
  const entries = (await readdir(diagramsDir)).filter(name => name.endsWith('.svg')).sort()
  assert.ok(entries.length >= 4, 'Expected diagram SVG files to exist.')
  for (const name of entries) {
    const content = await readFile(join(diagramsDir.pathname, name), 'utf8')
    assert.match(content, /^<svg\b[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, `${name}: missing svg root or xmlns`)
    assert.match(content, /<\/svg>\s*$/, `${name}: missing closing svg tag`)
    assert.match(content, /viewBox="0 0 \d+ \d+"/, `${name}: must declare numeric viewBox`)
    assert.doesNotMatch(content, /<defs\b/, `${name}: must not use <defs> to avoid SVGO ID collisions`)
    assert.doesNotMatch(content, /\bid="/, `${name}: must not use id attributes to avoid inline SVG collisions`)
    assert.doesNotMatch(content, /<script\b/i, `${name}: must not contain script elements`)
    assert.match(content, /var\(--color-/, `${name}: must use site CSS color tokens`)
    assert.match(content, /var\(--color-[a-z0-9-]+,\s*#[0-9a-fA-F]{6}\)/, `${name}: color tokens must include hex fallbacks`)
    for (const [, body] of content.matchAll(/<!--([\s\S]*?)-->/g)) {
      assert.doesNotMatch(body, /--/, `${name}: XML comment must not contain "--"`)
    }
    optimize(content, {path: name})
  }
})
