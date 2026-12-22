---
title: Freyja vs Rig, genai and async-openai
sidebar_label: Compared with others
description: "How Freyja compares with Rig, genai and async-openai, the other Rust crates for LLMs and agents, and when each one is the better choice."
---

# Compared with others

Rust has several good crates for working with language models. This page compares Freyja with the three that come up most often: [Rig](https://github.com/0xPlaygrounds/rig), [genai](https://github.com/jeremychone/rust-genai) and [async-openai](https://github.com/64bit/async-openai). Each one is a sound choice for some projects, and the last section says which.

The comparison was checked against each project's own README and docs.rs pages in December 2026, for Rig 0.47, genai 0.7, async-openai 0.43 and Freyja 0.10. All four are pre-1.0 and change quickly, so check the current docs before deciding. "Not documented" means the pages we read do not mention it, not that it is impossible.

## At a glance

| | Freyja | Rig | genai | async-openai |
|---|---|---|---|---|
| What it is | LLM client and agent library | Agent framework and coding-agent harness | Multi-provider chat client | Client for the OpenAI API |
| Providers | OpenAI, Anthropic, Gemini built in, and any endpoint that speaks one of four wire formats | About 27 built-in providers, such as OpenAI, Anthropic, Gemini, Ollama, Groq and DeepSeek | Many adapters, including OpenAI, Anthropic, Gemini, Ollama, Groq and DeepSeek, plus custom OpenAI-compatible endpoints | OpenAI, Azure, and OpenAI-compatible endpoints |
| One request type for every provider | Yes | Shared agent API, a client per provider | Yes | OpenAI types only |
| Runs the tool-calling loop | Yes | Yes | Not documented | Not documented |
| Tools | `#[tool]` turns a Rust function into one | Yes | Function-calling types | Not documented |
| Pause for human approval and resume later | Yes, even after a restart | Yes | Not documented | Not documented |
| MCP tools | `freyja-mcp` crate, as a client and a stdio server | `rig-rmcp` crate | Not documented | Not documented |
| Vector stores | In memory, SQLite, Postgres with pgvector | About 11 companion crates | Not documented | OpenAI's hosted vector stores |
| Keyword and hybrid search | Built in, in every bundled store | Not documented | Not documented | Not documented |
| Retry | `Retry` | Yes | Not documented | Yes, on rate limits |
| Fallback to a second model | `Fallback` | Through a hook | Not documented | Not documented |
| Token budget that stops a run | `Agent::token_budget` | An example built with hooks | Not documented | Not documented |
| Provider batch APIs | OpenAI and Anthropic | Not documented | Not documented | OpenAI |
| A setting the provider cannot honour | Refused with an error before anything is sent | Not documented | Not documented | Not documented |
| OpenTelemetry spans | With the `tracing` feature, following the GenAI semantic conventions | Yes | Not documented | Not documented |
| Test helpers | Scripted model, record and replay, conformance checks | Record and replay | Not documented | Not documented |

## What Freyja does differently

**It never quietly changes your request.** If you ask for something the chosen provider cannot do, Freyja returns an error before anything leaves your process. It does not drop the setting and send the rest. [Concepts](concepts.md) explains why, and [Errors](reference/errors.md) lists the refusals.

**Providers are wire formats, not a fixed list.** Freyja implements four wire formats: OpenAI Responses, Anthropic Messages, Gemini Interactions and OpenAI Chat Completions. Any endpoint that speaks one of them works through `Client::new`, without waiting for a preset. See [Custom endpoints](providers/custom.md).

**Cost control is part of the library.** `Agent::token_budget` ends a run at a limit you set, spend is priced in dollars from your price list, and batches run at half price on OpenAI and Anthropic. See [Controlling cost](guides/cost.md) and [Batches](guides/batches.md).

**Search by words comes with search by meaning.** Every bundled vector store also searches by keywords, and `Index::search_hybrid` combines the two, which finds product codes and names that a search by meaning misses. See [Retrieval](guides/retrieval.md).

**Every part is a trait with a test for it.** Storage, memory, models, embedders, tools, vector stores, token counting and hooks are traits, and `freyja::testing` has conformance checks for the storage and vector store you write. See [Extending Freyja](extending/index.md).

## When to choose something else

Choose **Rig** if you need a provider or vector database Freyja does not reach. It supports far more of both.

Choose **genai** if you only need chat across several providers, with streaming and embeddings, and no agent loop.

Choose **async-openai** if you use OpenAI alone and want its whole API, including batches and hosted vector stores, with types generated from OpenAI's own spec.

Choose **Freyja** if you want one request type across providers that refuses rather than guesses, agents with typed tools, human approval and cost limits built in, and retrieval that searches by meaning and by words together.
