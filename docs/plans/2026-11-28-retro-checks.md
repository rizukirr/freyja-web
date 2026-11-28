# retro-checks: Implementation Plan

**Spec:** docs/specs/2026-11-28-retro-checks-design.md
**Goal:** `npm test` fails when a docs page outside the low-level guide, the Client reference and the wire-format pages shows `client.generate` or `client.stream`.
**Architecture:** One new test file, `test/low-level-calls.test.mjs`, in the style of `test/diagrams.test.mjs`. It defines `findLowLevelCalls(root)`, proves it can fail on a fixture tree in a temporary directory, and asserts the real `docs/` has no match.

## Global constraints
- No new dependency. Node's `node:test`, `node:fs/promises`, `node:path` and `node:os` only.
- Runs under the existing `npm test` script, `node --test test/*.test.mjs`, which the deploy workflow already runs.
- No commit carries a Co-Authored-By line or any other trailer.

### Task 1: The low-level calls test → verify: `npm test` exits 0, and after appending the line `client.generate(&request)` to `docs/getting-started.md`, `npm test` exits non-zero

**Blocked by:** none

**Files:**
- Create: `test/low-level-calls.test.mjs`

- [ ] Step 1: Create `test/low-level-calls.test.mjs`:

```js
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {mkdir, mkdtemp, readdir, readFile, rm, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join, relative, sep} from 'node:path'
import {fileURLToPath} from 'node:url'

const docsDir = fileURLToPath(new URL('../docs/', import.meta.url))

// The docs lead with Agent. These pages are where the low-level calls belong.
const LOW_LEVEL = /client\.generate|client\.stream/
const ALLOWED_FILES = ['calling-the-model-directly.md', 'reference/client.md']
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
```

- [ ] Step 2: Run `npm test`.
- [ ] Step 3: Run `printf 'client.generate(&request)\n' >> docs/getting-started.md`, then `npm test`, which must exit non-zero, then `git checkout -- docs/getting-started.md` to restore the file.
- [ ] Step 4: Commit `test/low-level-calls.test.mjs` alone as "Test that the docs lead with Agent outside the low-level pages".
