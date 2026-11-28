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

const ASCII_DIAGRAM_CASES = [
  {
    sourcePath: 'docs/concepts.md',
    slug: 'concepts-wire-formats',
    ascii: [
      '```',
      '                        ┌─→ OpenAI Responses   → flat item list',
      'GenerateRequest ─────────┼─→ Gemini             → flat step list',
      '   (what you write)      ├─→ Anthropic          → nested blocks',
      '                        └─→ Chat Completions   → nested, dedicated tool role',
      '```'
    ].join('\n')
  },
  {
    sourcePath: 'docs/building-an-agent.md',
    slug: 'agent-tool-loop',
    ascii: [
      '```',
      '   you ──── question + tool declarations ────→ model',
      '   you ←─── "run add(20, 22)" ────────────────  model',
      '   you ──── "42" ──────────────────────────────→ model',
      '   you ←─── "20 + 22 is 42" ───────────────────  model',
      '```'
    ].join('\n')
  },
  {
    sourcePath: 'docs/internals/architecture.md',
    slug: 'architecture-crate-layout',
    ascii: [
      '```',
      'src/',
      '├── lib.rs                  # crate docs and flat public re-exports',
      '├── client.rs               # Client: conversion, transport, and dispatch',
      '├── dialect/',
      '│   ├── mod.rs              # public Dialect and private WireDialect',
      '│   ├── refusal.rs          # capability refusals',
      '│   ├── openai_responses/   # request, response, and stream conversions',
      '│   ├── openai_chat/',
      '│   ├── gemini/',
      '│   └── anthropic/',
      '├── endpoint/',
      '│   ├── mod.rs              # EndpointConfig, Auth, and endpoint behaviour',
      '│   └── presets.rs          # maintained EndpointPreset values',
      '├── error.rs                # Error and TransportError',
      '├── model/                  # neutral requests, responses, messages, and tools',
      '├── stream/                 # SSE framing, decoding, assembly, and public events',
      '└── transport/              # shared HTTP request and status handling',
      '```'
    ].join('\n')
  },
  {
    sourcePath: 'docs/internals/architecture.md',
    slug: 'architecture-request-flow',
    ascii: [
      '```',
      'GenerateRequest',
      '  -> Dialect selected by EndpointConfig',
      '  -> private WireDialect::build',
      '  -> transport::post',
      '  -> private WireDialect::parse',
      '  -> GenerateResponse',
      '```'
    ].join('\n')
  },
  {
    sourcePath: 'docs/internals/architecture.md',
    slug: 'architecture-streaming-pipeline',
    ascii: [
      '```',
      'response bytes',
      '  -> stream::SseBuffer       frames, independent of dialect',
      '  -> dialect::<name>::Decoder RawDelta values, dialect-specific',
      '  -> stream::Assembler       neutral events and GenerateResponse',
      '```'
    ].join('\n')
  },
  {
    sourcePath: 'docs/internals/capability-model.md',
    slug: 'capability-three-layers',
    ascii: [
      '```',
      '   ┌──────────────────────────────────────────────────────────────────┐',
      '   │  MODEL         "will gpt-5.6 accept reasoning effort \'max\'?"     │',
      '   │                changes weekly · nobody knows in advance          │',
      '   ├──────────────────────────────────────────────────────────────────┤',
      '   │  ENDPOINT      "does this deployment allow `labels`?"            │',
      '   │                changes monthly · the operator knows, and         │',
      '   │                tells Freyja through EndpointConfig               │',
      '   ├──────────────────────────────────────────────────────────────────┤',
      '   │  WIRE FORMAT   "is there a field for this at all?"               │',
      '   │                changes yearly · provable by construction         │',
      '   │                                                                  │',
      '   │                ◀── the only layer Freyja can see ───────────     │',
      '   └──────────────────────────────────────────────────────────────────┘',
      '```'
    ].join('\n')
  },
  {
    sourcePath: 'docs/internals/capability-model.md',
    slug: 'capability-refusal-law',
    ascii: [
      '```',
      '   a field set on GenerateRequest',
      '              │',
      '              ▼',
      '   ┌─────────────────────────────────────────┐',
      '   │ does this dialect have a wire location  │',
      '   │ for it?                                 │',
      '   └─────────────────────────────────────────┘',
      '        │                          │',
      '       no                         yes',
      '        │                          │',
      '        ▼                          ▼',
      '   UnsupportedCapability      translate and send',
      '   (the only legitimate            │',
      '    refusal, and it is        ┌────┴────┐',
      '    provable once)            ▼         ▼',
      '                          accepted   BadRequest',
      '                                     (the vendor\'s answer,',
      '                                      in the vendor\'s words)',
      '```'
    ].join('\n')
  },
  {
    sourcePath: 'docs/internals/capability-model.md',
    slug: 'capability-failure-asymmetry',
    ascii: [
      '```',
      '   a wrong refusal            a wrong send',
      '   ───────────────            ────────────',
      '   silent                     loud',
      '   permanent                  stops the day the vendor changes',
      '   no signal to the caller    a BadRequest with the vendor\'s text',
      '   costs a capability         costs one round trip',
      '```'
    ].join('\n')
  },
  {
    sourcePath: 'docs/internals/capability-model.md',
    slug: 'capability-neutral-vs-hatch',
    ascii: [
      '```',
      '   a vendor feature',
      '          │',
      '          ▼',
      '   ┌──────────────────────────────────────────────────────┐',
      '   │ do two or more dialects have a wire location for it, │',
      '   │ and does it name an intent rather than a field?      │',
      '   └──────────────────────────────────────────────────────┘',
      '        │                                  │',
      '       yes                                no',
      '        │                                  │',
      '        ▼                                  ▼',
      '   the neutral model                  extra_for(dialect, …)',
      '   11 fields, genuinely portable      reachable, scoped, and',
      '   one name per capability            unportable on purpose',
      '```'
    ].join('\n')
  },
  {
    sourcePath: 'docs/internals/capability-model.md',
    slug: 'capability-rack-and-engines',
    ascii: [
      '```',
      '                    ┌──────────────────────────────┐',
      '   GenerateRequest ─│  Client  (the rack)          │',
      '                    │  picks a dialect, posts,     │',
      '                    │  classifies the failure      │',
      '                    └───┬──────┬──────┬──────┬─────┘',
      '                        │      │      │      │',
      '                     ┌──▼──┐┌──▼──┐┌──▼──┐┌──▼──┐',
      '                     │ Resp││ Chat││ Gem ││ Anth│   each owns its own',
      '                     └─────┘└─────┘└─────┘└─────┘   conversion, both ways',
      '```'
    ].join('\n')
  },
  {
    sourcePath: 'docs/internals/capability-model.md',
    slug: 'capability-build-pipeline',
    ascii: [
      '```',
      '   GenerateRequest',
      '        │',
      '        ▼',
      '   Provider::build ────────────▶ types::Request::build   ◀── refusals fire here',
      '        │                        (per dialect)               and nowhere else',
      '        ▼',
      '   to_value ───────────────────▶ serialize, then merge   ◀── escape hatches',
      '        │                        config.extra_body,          merge here',
      '        │                        then request.extra',
      '        ▼',
      '   Client::post ───────────────▶ the network',
      '```'
    ].join('\n')
  },
  {
    sourcePath: 'docs/internals/adding-a-dialect.md',
    slug: 'dialect-module-layout',
    ascii: [
      '```',
      'src/dialect/<name>/',
      '├── mod.rs       # private WireDialect implementation and stream Decoder',
      '├── request.rs   # request wire types and conversion',
      '├── response.rs  # response wire types and normalization',
      '└── stream.rs    # SSE frame decoding',
      '```'
    ].join('\n')
  }
]

test('adaptDocument replaces all 12 ASCII diagrams in LF and CRLF while preserving literal error output', () => {
  const literalErrorBlock = [
    '```',
    'ours    Gemini does not support reasoning effort \'max\'',
    'theirs  The value \'max\' is not supported for \'generation_config.thinking_level\'.',
    '        Supported values: \'minimal\', \'low\', \'medium\', \'high\'.',
    '```'
  ].join('\n')

  for (const {sourcePath, slug, ascii} of ASCII_DIAGRAM_CASES) {
    for (const eol of ['\n', '\r\n']) {
      const sample = `Intro\n\n${ascii}\n\n${literalErrorBlock}\n`.replaceAll('\n', eol)
      const adapted = adaptDocument(sample, sourcePath, '0.5.0')
      assert.match(adapted, new RegExp(`!\\[[^\\]]+\\]\\(/img/diagrams/${slug}\\.svg\\)`), `${sourcePath} (${JSON.stringify(eol)})`)
      assert.ok(!adapted.includes(ascii) && !adapted.includes(ascii.replaceAll('\n', '\r\n')), `${sourcePath}: ASCII diagram remained`)
      assert.ok(adapted.includes(literalErrorBlock.replaceAll('\n', eol)), `${sourcePath}: literal error block was altered`)
      assert.equal(adaptDocument(adapted, sourcePath, '0.5.0'), adapted, `${sourcePath}: replacement is not idempotent`)
    }
  }
})

test('adaptDocument inserts storage and streaming diagrams cleanly and idempotently', () => {
  const insertionCases = [
    {
      sourcePath: 'docs/reference/storage.md',
      slug: 'storage-conversation-flow',
      sectionStart: '## Starting a conversation\n\nFlow paragraph.',
      nextHeading: '## `Agent::memory` shapes what is sent',
      preservedBlock: '```\n{"header":{"version":1}}\n```'
    },
    {
      sourcePath: 'docs/reference/streaming.md',
      slug: 'streaming-event-assembly',
      sectionStart: '## Fragments are never exposed\n\nThose arrive as deltas.',
      nextHeading: '## into_response',
      preservedBlock: '```\nprobe stream failed: a single event grew past 16777216 bytes without ending\n```'
    }
  ]

  for (const {sourcePath, slug, sectionStart, nextHeading, preservedBlock} of insertionCases) {
    for (const eol of ['\n', '\r\n']) {
      const input = `${sectionStart}\n\n${nextHeading}\n\n${preservedBlock}\n`.replaceAll('\n', eol)
      const first = adaptDocument(input, sourcePath, '0.5.0')
      const expectedPattern = new RegExp(`!\\[[^\\]]+\\]\\(/img/diagrams/${slug}\\.svg\\)${eol}${eol}${nextHeading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`)
      assert.match(first, expectedPattern, `${sourcePath}: missing inserted diagram before ${nextHeading}`)
      assert.equal(first.match(new RegExp(`/img/diagrams/${slug}\\.svg`, 'g'))?.length, 1)
      assert.ok(first.includes(preservedBlock.replaceAll('\n', eol)))
      assert.equal(adaptDocument(first, sourcePath, '0.5.0'), first, `${sourcePath}: insertion is not idempotent`)
    }
  }
})

test('committed documentation embeds all 14 diagrams and adaptDocument is a no-op on them', async () => {
  const diagramFiles = new Set((await readdir(new URL('../static/img/diagrams/', import.meta.url))).filter(name => name.endsWith('.svg')))
  const committedDocs = [
    ['docs/concepts.md', ['concepts-wire-formats']],
    ['docs/building-an-agent.md', ['agent-tool-loop']],
    ['docs/internals/architecture.md', ['architecture-crate-layout', 'architecture-request-flow', 'architecture-streaming-pipeline']],
    ['docs/internals/capability-model.md', ['capability-three-layers', 'capability-refusal-law', 'capability-failure-asymmetry', 'capability-neutral-vs-hatch', 'capability-rack-and-engines', 'capability-build-pipeline']],
    ['docs/internals/adding-a-dialect.md', ['dialect-module-layout']],
    ['docs/reference/storage.md', ['storage-conversation-flow']],
    ['docs/reference/streaming.md', ['streaming-event-assembly']]
  ]

  for (const [docPath, slugs] of committedDocs) {
    const content = await readFile(new URL(`../${docPath}`, import.meta.url), 'utf8')
    assert.equal(adaptDocument(content, docPath, '0.5.0'), content, `${docPath} is not idempotent under adaptDocument`)
    for (const slug of slugs) {
      assert.ok(content.includes(`(/img/diagrams/${slug}.svg)`), `${docPath} missing /img/diagrams/${slug}.svg`)
      assert.ok(diagramFiles.has(`${slug}.svg`), `Missing static/img/diagrams/${slug}.svg`)
    }
  }

  const capabilityDoc = await readFile(new URL('../docs/internals/capability-model.md', import.meta.url), 'utf8')
  assert.ok(capabilityDoc.includes("ours    Gemini does not support reasoning effort 'max'"))
  const streamingDoc = await readFile(new URL('../docs/reference/streaming.md', import.meta.url), 'utf8')
  assert.ok(streamingDoc.includes('probe stream failed: a single event grew past 16777216 bytes without ending'))
  const storageDoc = await readFile(new URL('../docs/reference/storage.md', import.meta.url), 'utf8')
  assert.ok(storageDoc.includes('{"header":{"version":1}}'))
})
