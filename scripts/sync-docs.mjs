import {execFileSync} from 'node:child_process'
import {mkdir, readFile, writeFile} from 'node:fs/promises'
import {dirname, resolve, relative, sep} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'

const siteRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const DIAGRAM_REPLACEMENTS = {
  'docs/concepts.md': [
    {
      ascii: [
        '```',
        '                        ┌─→ OpenAI Responses   → flat item list',
        'GenerateRequest ─────────┼─→ Gemini             → flat step list',
        '   (what you write)      ├─→ Anthropic          → nested blocks',
        '                        └─→ Chat Completions   → nested, dedicated tool role',
        '```'
      ].join('\n'),
      image: '![Freyja converts between one neutral request or response model and four provider wire dialects](/img/diagrams/concepts-wire-formats.svg)'
    }
  ],
  'docs/building-an-agent.md': [
    {
      ascii: [
        '```',
        '   you ──── question + tool declarations ────→ model',
        '   you ←─── "run add(20, 22)" ────────────────  model',
        '   you ──── "42" ──────────────────────────────→ model',
        '   you ←─── "20 + 22 is 42" ───────────────────  model',
        '```'
      ].join('\n'),
      image: '![Sequence diagram showing the agent tool loop between Your code and Model, with tool execution staying local](/img/diagrams/agent-tool-loop.svg)'
    }
  ],
  'docs/internals/architecture.md': [
    {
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
      ].join('\n'),
      image: '![Freyja src crate layout across public API, dispatch core, and crate-private internal bands](/img/diagrams/architecture-crate-layout.svg)'
    },
    {
      ascii: [
        '```',
        'GenerateRequest',
        '  -> Dialect selected by EndpointConfig',
        '  -> private WireDialect::build',
        '  -> transport::post',
        '  -> private WireDialect::parse',
        '  -> GenerateResponse',
        '```'
      ].join('\n'),
      image: '![Six-stage request pipeline from GenerateRequest to GenerateResponse with Client::check stopping at WireDialect::build](/img/diagrams/architecture-request-flow.svg)'
    },
    {
      ascii: [
        '```',
        'response bytes',
        '  -> stream::SseBuffer       frames, independent of dialect',
        '  -> dialect::<name>::Decoder RawDelta values, dialect-specific',
        '  -> stream::Assembler       neutral events and GenerateResponse',
        '```'
      ].join('\n'),
      image: '![Four-stage streaming pipeline showing shared dialect-independent layers and the dialect-specific decoder](/img/diagrams/architecture-streaming-pipeline.svg)'
    }
  ],
  'docs/internals/capability-model.md': [
    {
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
      ].join('\n'),
      image: '![Three layers of knowledge: Model, Endpoint, and Wire Format](/img/diagrams/capability-three-layers.svg)'
    },
    {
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
      ].join('\n'),
      image: '![The refusal law decision flow from a GenerateRequest field to UnsupportedCapability or vendor send](/img/diagrams/capability-refusal-law.svg)'
    },
    {
      ascii: [
        '```',
        '   a wrong refusal            a wrong send',
        '   ───────────────            ────────────',
        '   silent                     loud',
        '   permanent                  stops the day the vendor changes',
        '   no signal to the caller    a BadRequest with the vendor\'s text',
        '   costs a capability         costs one round trip',
        '```'
      ].join('\n'),
      image: '![Failure asymmetry: a wrong refusal versus a wrong send](/img/diagrams/capability-failure-asymmetry.svg)'
    },
    {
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
      ].join('\n'),
      image: '![Feature admission: the neutral model versus extra_for escape hatch](/img/diagrams/capability-neutral-vs-hatch.svg)'
    },
    {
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
      ].join('\n'),
      image: '![The rack dispatches and the four dialect engines translate](/img/diagrams/capability-rack-and-engines.svg)'
    },
    {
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
      ].join('\n'),
      image: '![Four-stage request build pipeline showing where refusals fire and escape hatches merge](/img/diagrams/capability-build-pipeline.svg)'
    }
  ],
  'docs/internals/adding-a-dialect.md': [
    {
      ascii: [
        '```',
        'src/dialect/<name>/',
        '├── mod.rs       # private WireDialect implementation and stream Decoder',
        '├── request.rs   # request wire types and conversion',
        '├── response.rs  # response wire types and normalization',
        '└── stream.rs    # SSE frame decoding',
        '```'
      ].join('\n'),
      image: '![Dialect module layout translating between neutral src/model types and vendor wire JSON and SSE frames](/img/diagrams/dialect-module-layout.svg)'
    }
  ]
}

const DIAGRAM_INSERTIONS = {
  'docs/reference/storage.md': [
    {
      beforeHeading: '## `Agent::memory` shapes what is sent',
      image: '![Conversation::send pipeline across Storage::load, Memory::recall with the State slot, Repair pass, Agent loop, and Storage::append](/img/diagrams/storage-conversation-flow.svg)'
    }
  ],
  'docs/reference/streaming.md': [
    {
      beforeHeading: '## into_response',
      image: '![Client::stream fragment assembly: EventStream passes text and refusal deltas through live, buffers tool arguments and reasoning chunks until complete, emits Done, and converts via into_response() to GenerateResponse](/img/diagrams/streaming-event-assembly.svg)'
    }
  ]
}

function replaceDiagramBlock(content, ascii, image) {
  const crlfAscii = ascii.replaceAll('\n', '\r\n')
  return content.replaceAll(ascii, image).replaceAll(crlfAscii, image)
}

function insertDiagramBeforeHeading(content, beforeHeading, image) {
  const imagePath = image.match(/\(([^)]+)\)$/)?.[1]
  if (content.includes(image) || (imagePath && content.includes(imagePath))) return content
  const escapedHeading = beforeHeading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = new RegExp(`(?:\\r?\\n)+(?=${escapedHeading}(?:\\r?\\n|$))`)
  return content.replace(pattern, match => {
    const eol = match.includes('\r\n') ? '\r\n' : '\n'
    return `${eol}${eol}${image}${eol}${eol}`
  })
}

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
  for (const {ascii, image} of DIAGRAM_REPLACEMENTS[sourcePath] ?? []) {
    result = replaceDiagramBlock(result, ascii, image)
  }
  for (const {beforeHeading, image} of DIAGRAM_INSERTIONS[sourcePath] ?? []) {
    result = insertDiagramBeforeHeading(result, beforeHeading, image)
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
