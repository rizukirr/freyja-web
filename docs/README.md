---
id: index
slug: /
---

# Freyja documentation

A Rust library for talking to large language models, and for building agents on top of them. One request type, four wire formats, any compatible endpoint.

New here? Read [Introduction](introduction.md), then [Getting started](getting-started.md).

## Learn

Read these in order the first time. About twenty minutes end to end.

| | |
|---|---|
| [Introduction](introduction.md) | What Freyja is, what it is not, and why it exists |
| [Features](features.md) | What works today, and what does not |
| [Getting started](getting-started.md) | Install, set a key, make a call |
| [Concepts](concepts.md) | The five ideas everything else follows from |
| [Building an agent](building-an-agent.md) | A short tutorial: a tool, an agent, a conversation, and what will bite you |
| [Calling the model directly](calling-the-model-directly.md) | The low-level calls under Agent: one request, typed output, raw streams, your own loop |

## Extending Freyja

Freyja's contracts are public, so a crate of your own can add a storage backend, a vector search, a local model or an exporter. [Building on Freyja](extending/index.md) maps what you can build to the trait it implements, and covers publishing a crate. Each trait then has its own page, with its contract, a worked example and how to test it.

| | |
|---|---|
| [Tool](extending/tool.md) | A function the model can call, written by hand or wrapping another tool |
| [Storage](extending/storage.md) | Where a conversation is kept between sends |
| [Memory](extending/memory.md) | What the model sees of a conversation on each send |
| [TokenCounter](extending/token-counter.md) | How many tokens a message costs, for windows with a token budget |
| [Model](extending/model.md) | A model Freyja cannot reach over HTTP, or a wrapper around one |
| [Embedder](extending/embedder.md) | Text to vectors, from a local model or a service Freyja does not speak |
| [Hook](extending/hook.md) | Code that runs around every model call and tool call |

## Core concepts

One guide for each part of Freyja you build with.

| | |
|---|---|
| [Agents](guides/agents.md) | The builder, parallel tool calls, the guard, the `Run` and why it stopped |
| [Conversations](guides/conversations.md) | Sending, streaming, what is stored, summaries and compaction |
| [Memory](guides/memory.md) | Windows, token budgets, summaries, and writing your own `Memory` |
| [Hooks](guides/hooks.md) | Code that watches every model call and tool call, and can end a run |
| [Human approval](guides/human-approval.md) | Pausing on `Decision::Ask` and resuming, even after a restart |
| [Long-running agents](guides/long-running-agents.md) | Continuing a failed run, staying inside the context limit, and messaging a running agent |
| [Multi-agent](guides/multi-agent.md) | An agent as a tool, and a `Team` that hands a conversation over |
| [Structured output](guides/structured-output.md) | Typed answers from a schema |
| [Media](guides/media.md) | Images in a prompt |
| [Observability](guides/observability.md) | `Tracing`, the run span, token budgets and cost |
| [Testing](guides/testing.md) | A scripted model, record and replay, and storage conformance |

## Providers

| | |
|---|---|
| [Providers overview](providers/README.md) | Built-in versus custom, and how to choose |
| [OpenAI](providers/openai.md) | Responses API |
| [Gemini](providers/gemini.md) | Interactions API |
| [Anthropic](providers/anthropic.md) | Messages API |
| [OpenAI Chat Completions](providers/openai-chat.md) | The format most third-party vendors speak |
| [Custom providers](providers/custom.md) | Reaching any endpoint Freyja does not ship |

## Reference

Look these up rather than reading them through. Generated rustdoc is on [docs.rs](https://docs.rs/freyja).

| | |
|---|---|
| [Client](reference/client.md) | `Client`, `EndpointPreset`, `EndpointConfig`, credentials, HTTP |
| [Requests](reference/requests.md) | `GenerateRequest` and every builder method |
| [Messages](reference/messages.md) | `Message`, `Role`, `InputContent` |
| [Tools](reference/tools.md) | `#[tool]`, `Tool`, `ToolDefinition`, dispatch, and the full round trip |
| [Storage](reference/storage.md) | `Storage`, `Memory`, `Conversation`, and where a conversation lives between calls, in memory or in a file |
| [Responses](reference/responses.md) | `GenerateResponse`, `OutputContent`, `ResponseStatus`, `Usage` |
| [Streaming](reference/streaming.md) | `Client::stream`, `EventStream`, `StreamEvent`, `into_response` |
| [Errors](reference/errors.md) | `Error` and how to handle each variant |

Wire formats, for debugging an `Api` error against the native JSON: [OpenAI](reference/wire/openai.md), [Chat Completions](reference/wire/openai-chat.md), [Gemini](reference/wire/gemini.md), [Anthropic](reference/wire/anthropic.md).

## Contributing

For working on Freyja itself rather than with it.

| | |
|---|---|
| [Architecture](internals/architecture.md) | How the crate is laid out and why |
| [Capability model](internals/capability-model.md) | What Freyja may decide on a vendor's behalf, and why it is almost nothing |
| [Adding a dialect](internals/adding-a-dialect.md) | Implementing a new wire format |

## Conventions

Samples assume these imports unless stated otherwise:

```rust
use freyja::{Client, GenerateRequest, Message, EndpointPreset, Role};
```

Samples that make a network call are written as if inside an `async fn` returning `Result<(), freyja::Error>`.

## Status

Phases 0 through 2 are complete and Phase 3 has started. Typed tools, the provider-neutral round trip, streaming, and a conversation held between calls through `Storage`, with what the model sees chosen by a `Memory` on the agent, by turn group or by token budget, with a summary of what the window drops, and in a file that survives the process, are implemented. Hooks, approval, tracing, agents as tools and teams are implemented too, and retries remain deliberately caller-owned. [Features](features.md) has the honest boundary, and the [roadmap](https://github.com/rizukirr/freyja#roadmap) has what is planned.
