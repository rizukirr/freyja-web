import assert from 'node:assert/strict'
import {test} from 'node:test'
import {mkdir, mkdtemp, readdir, readFile, rm, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join, relative, sep} from 'node:path'
import {fileURLToPath} from 'node:url'

const docsDir = fileURLToPath(new URL('../docs/', import.meta.url))

// The docs lead with Agent. These pages are where the low-level calls belong.
const LOW_LEVEL = /client\.generate|client\.stream/
const ALLOWED_FILES = [
  'calling-the-model-directly.md',
  'reference/client.md',
  'guides/structured-output.md',
]
const ALLOWED_DIRS = ['reference/wire/', 'specs/', 'plans/']

async function findLowLevelCalls(root) {
  const found = []
  for (const entry of await readdir(root, {recursive: true, withFileTypes: true})) {
    if (!entry.isFile() || !/\.mdx?$/.test(entry.name)) continue
    const path = join(entry.parentPath, entry.name)
    const rel = relative(root, path).split(sep).join('/')
    if (ALLOWED_FILES.includes(rel) || ALLOWED_DIRS.some(dir => rel.startsWith(dir))) continue
    const lines = (await readFile(path, 'utf8')).split('\n')
    lines.forEach((line, index) => {
      if (LOW_LEVEL.test(line)) found.push(`${rel}:${index + 1}`)
    })
  }
  return found.sort()
}

test('findLowLevelCalls reports a guide page and skips the allowed pages', async () => {
  const root = await mkdtemp(join(tmpdir(), 'freyja-low-level-'))
  try {
    await mkdir(join(root, 'reference', 'wire'), {recursive: true})
    const call = 'let response = client.generate(&request).await?;\n'
    await writeFile(join(root, 'getting-started.md'), `# Getting started\n\n${call}`)
    await writeFile(join(root, 'calling-the-model-directly.md'), call)
    await writeFile(join(root, 'reference', 'client.md'), call)
    await writeFile(join(root, 'reference', 'wire', 'openai.md'), call)
    assert.deepEqual(await findLowLevelCalls(root), ['getting-started.md:3'])
  } finally {
    await rm(root, {recursive: true, force: true})
  }
})

test('docs lead with Agent outside the low-level pages', async () => {
  const found = await findLowLevelCalls(docsDir)
  assert.deepEqual(
    found,
    [],
    `Low-level calls belong in docs/calling-the-model-directly.md. Use Agent at:\n${found.join('\n')}`
  )
})
