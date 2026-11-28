import assert from 'node:assert/strict'
import {test} from 'node:test'
import {mkdtemp, mkdir, writeFile, readdir, readFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {adaptDocument, syncDocs} from '../scripts/sync-docs.mjs'

test('sync imports tracked public documents, excludes private notes, and preserves source', async () => {
  const temporary = await mkdtemp(join(tmpdir(), 'freyja-docs-test-'))
  const source = join(temporary, 'source')
  const destination = join(temporary, 'website')
  await mkdir(join(source, 'docs', 'specs'), {recursive: true})
  await writeFile(join(source, 'Cargo.toml'), '[package]\nversion = "0.5.0"\n')
  const original = '# Start\n\nfreyja = "0.1"\n'
  await writeFile(join(source, 'docs', 'getting-started.md'), original)
  await writeFile(join(source, 'docs', 'untracked.md'), 'Private untracked draft')
  await writeFile(join(source, 'docs', 'specs', 'secret.md'), 'Private design')
  execFileSync('git', ['init', '--quiet', source])
  execFileSync('git', ['-C', source, 'add', 'docs/getting-started.md', 'docs/specs/secret.md'])
  assert.deepEqual(await syncDocs(source, destination), {count: 1, version: '0.5.0'})
  assert.deepEqual(await readdir(join(destination, 'docs')), ['getting-started.md'])
  assert.match(await readFile(join(destination, 'docs', 'getting-started.md'), 'utf8'), /freyja = "0\.5"/)
  assert.equal(await readFile(join(source, 'docs', 'getting-started.md'), 'utf8'), original)
})

test('README landing pages receive stable routes and external roadmap links', () => {
  const root = adaptDocument('# Docs\n[Roadmap](../README.md#roadmap)', 'docs/README.md', '0.5.0')
  assert.match(root, /id: index\nslug: \/\n/)
  assert.match(root, /https:\/\/github.com\/rizukirr\/freyja#roadmap/)
  assert.match(adaptDocument('# Providers', 'docs/providers/README.md', '0.5.0'), /slug: \/providers\//)
})

test('sync refuses to write into the source repository', async () => {
  await assert.rejects(syncDocs('/tmp/freyja-same-directory', '/tmp/freyja-same-directory'), /must be different/)
})

test('repository source links point to GitHub while documentation links stay relative', () => {
  const source = '[Source](../../src/dialect/refusal.rs) and [Again](../../src/dialect/refusal.rs). [Concepts](../concepts.md)'
  const result = adaptDocument(source, 'docs/internals/capability-model.md', '0.5.0')
  assert.equal(result.match(/https:\/\/github.com\/rizukirr\/freyja\/blob\/main\/src\/dialect\/refusal\.rs/g)?.length, 2)
  assert.ok(result.includes('[Concepts](../concepts.md)'))
})
