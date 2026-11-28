import {execFileSync} from 'node:child_process'
import {mkdir, readFile, writeFile} from 'node:fs/promises'
import {dirname, resolve, relative, sep} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'

const siteRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')

export function adaptDocument(content, sourcePath, version) {
  let result = content
    .replaceAll('(../README.md#roadmap)', '(https://github.com/rizukirr/freyja#roadmap)')
    .replaceAll('(../../src/dialect/refusal.rs)', '(https://github.com/rizukirr/freyja/blob/main/src/dialect/refusal.rs)')
    .replaceAll('(concepts.md#opaque-state)', '(concepts.md#5-opaque-state)')
  if (sourcePath === 'docs/getting-started.md') {
    result = result
      .replace(/freyja = "[\d.]+"/, `freyja = "${version.split('.').slice(0, 2).join('.')}"`)
      .replace('and brings three dependencies with it: `reqwest`, `serde`, `serde_json`.', 'and uses `reqwest`, `serde`, `serde_json`, `schemars`, `futures-util`, and its companion macro crate. The optional `tracing` feature adds tracing integration.')
      .replace('so one using `tool_choice` fails on Gemini and one using `previous_response_id` fails on Anthropic.', 'so one using `previous_response_id` fails on Anthropic or Chat Completions.')
  }
  if (sourcePath === 'docs/introduction.md') {
    result = result.replace('Streaming works on every dialect, but retries and automatic tool dispatch do not exist yet.', 'Streaming and automatic tool dispatch work on every dialect. Retries are caller-owned, and multi-agent orchestration is not implemented.')
  }
  if (sourcePath.endsWith('/README.md')) {
    result = `---\nid: index\nslug: /${sourcePath.slice(5, -9)}\n---\n\n${result}`
  }
  return result
}

export async function syncDocs(sourceRoot, destinationRoot = siteRoot) {
  const source = resolve(sourceRoot)
  if (source === resolve(destinationRoot)) throw new Error('The source library and website must be different directories.')
  const manifest = await readFile(resolve(source, 'Cargo.toml'), 'utf8')
  const version = /^version\s*=\s*"([\d.]+)"/m.exec(manifest)?.[1]
  if (!version) throw new Error('Could not read Freyja version from Cargo.toml.')
  const tracked = execFileSync('git', ['-C', source, 'ls-files', '-z', '--', 'docs'], {encoding: 'utf8'})
    .split('\0')
    .filter(path => path.endsWith('.md') && !/^docs\/(plans|specs|notes|reviews|verifications)\//.test(path))
  if (!tracked.length) throw new Error('The source repository has no tracked public Markdown docs.')
  const documents = await Promise.all(tracked.map(async path => ({path, content: adaptDocument(await readFile(resolve(source, path), 'utf8'), path, version)})))
  for (const document of documents) {
    const target = resolve(destinationRoot, document.path)
    const targetRelative = relative(resolve(destinationRoot), target)
    if (targetRelative.startsWith(`..${sep}`) || targetRelative === '..') throw new Error(`Invalid documentation path: ${document.path}`)
    await mkdir(dirname(target), {recursive: true})
    await writeFile(target, document.content)
  }
  return {count: documents.length, version}
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const source = process.argv[2] || process.env.FREYJA_SOURCE || resolve(siteRoot, '../freyja')
    const result = await syncDocs(source)
    console.log(`Imported ${result.count} public documents from Freyja ${result.version}.`)
  } catch (error) {
    console.error(`Documentation sync failed: ${error.message}`)
    process.exitCode = 1
  }
}
