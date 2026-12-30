# Features

What Freyja does today, and what it does not. The second list matters as much as the first, so it is on the same page rather than hidden.

## What works

### Talking to models

| | |
|---|---|
| Text generation | Yes, on every provider |
| Images in a prompt | Yes, by URL or `data:` URI |
| System instructions | Yes, placed correctly per provider automatically |
| Model selection | Yes, or leave it unset and take the endpoint's default |
| Sampling controls | `max_tokens`, `temperature`, `top_p` |
| Reasoning effort | Yes, on every dialect; a level a vendor lacks is that vendor's rejection |
| Asking before sending | `Client::check`, no network call and no key used |
| Structured output | JSON schema, and free JSON where the provider offers it |
| Typed responses | `ResponseFormat::of::<T>()` derives the schema from a type, and `generate_as::<T>()` or an agent's `Run::parse` deserializes the answer, see [Structured output](guides/structured-output.md) |
| Strict-mode schemas | `strict_schema()` rewrites a schema into the subset OpenAI accepts |
| Vendor-only fields | `extra_for()`, scoped to a dialect so the request stays portable |
| Token accounting | Yes, normalized across providers |
| Streaming | Yes, on every dialect, see [Streaming](reference/streaming.md) |

Streaming delivers the same answer incrementally, and a drained stream converts back into the same `GenerateResponse`, so a streamed send runs the same loop as a plain one. Tool-call arguments and reasoning blobs are assembled for you and surface only once complete, so nothing stitches partial JSON.

### Building agents

| | |
|---|---|
| Declaring tools | Yes, with JSON Schema parameters |
| Typed tool functions | `#[tool]` derives the schema and JSON executor from a sync or async function |
| Constraining tool choice | Auto, none, required, or a named tool |
| The full tool round trip | **Yes, verified against live APIs**, not just tested offline |
| Multi-turn conversations | Yes, transcripts are plain data you own |
| Reasoning state replay | Handled for you, see [Concepts](concepts.md#5-opaque-state) |
| Group-aware trimming | `window_by_groups` is public, so a `Memory` of your own applies the same rule `Window::last` does |
| Token-budget trimming | `window_by_tokens` is public, so a `Memory` of your own applies the same rule `Window::tokens` does, given a `TokenCounter` |
| Summarizing dropped turns | `Summarizer` is public, so a `Memory` of your own can summarize what it trims inside its own `recall`, the way `Window::summarize` does |
| Token estimation | `HeuristicCounter`, a dependency-free estimate that counts media by what it shows, or any `Fn(&Message) -> usize + Send` closure wrapping a real tokenizer |
| Automatic loop orchestration | `Agent` runs the tool-calling loop for you and dispatches parallel tool calls concurrently, eight at a time |
| Hooks | `Agent::hook` takes a `Hook` that sees every model call and tool call and can end the run, see [Hooks](guides/hooks.md) |
| Tracing and run spans | The `tracing` feature adds the `Tracing` hook and a `run` span per run, see [Observability](guides/observability.md) |
| Token budgets | `Agent::token_budget` ends a run with `StopReason::OverBudget`, see [Observability](guides/cost.md#token-budget) |
| Record and replay | `ScriptedModel` scripts answers, usage and failures, `Cassette` records a real run once and replays it after, and `HashEmbedder` tests retrieval, all with no key, see [Testing](guides/testing.md) |
| Pause and resume | A guard answers `Decision::Ask`, and `Conversation::resume` carries on, even after a restart, see [Human approval](guides/human-approval.md) |
| Continuing a failed run | Each step is saved as it finishes, and `Conversation::resume` continues from the last one after an error, a crash or a turn limit, see [Long-running agents](guides/long-running-agents.md) |
| Keeping a long run inside the context | `Agent::tool_output_limit` and `Agent::old_tool_output_limit` shorten tool output, and `Agent::summarize_at` summarizes older steps during the run |
| Messages to a running agent | `Conversation::inbox` sends a message to a run in progress, or queues a follow-up |
| Agents as tools and teams | `Agent::into_tool` lends work to another agent, and `Team` hands a conversation over, see [Multi-agent](guides/multi-agent.md) |
| Refusing a tool call | `Agent::guard` vets every requested call, and a refusal reaches the model as text it can act on |
| Tools that hold state | Implement `Tool` on a struct; its fields are per-agent state |
| Per-run data in a tool | `Context` is handed to every call and never sent to the model |
| Tools defined at runtime | `name` and `definition` are values, so an MCP-shaped tool needs no compile-time type |
| Tools that fail | A `Result` return reaches the model as error text it can recover from |
| Choosing what the model sees | `Agent::memory` takes a `Memory`, which works with any `Storage` and leaves every stored turn in place. `Window::last` keeps pinned turns and the most recent turns |
| Bounding a transcript by token budget | `Window::tokens` keeps pinned turns and the most recent turn groups fitting an estimated budget |
| Summarizing what a window drops | `Window::summarize` sends one summary message in place of the turns its window drops, made by a `Summarizer` at half the window and reused until the window needs to drop more. `Conversation::summary` reads it and `Conversation::compact` makes one now |
| A conversation that survives a restart | `JsonlStorage::open(path)` keeps one conversation in a file, one JSON record per line, as a pure store, and keeps the state slot, so a summary survives the restart too |
| A conversation in a database | The `freyja-sqlx` crate's `PgStorage`, `MySqlStorage` and `SqliteStorage` keep many conversations in Postgres, MySQL or SQLite, in two tables, with the state slot. It is a separate crate, so the core compiles no database driver. See [Storage](reference/storage.md#freyja-sqlx-keeps-it-in-postgres-mysql-or-sqlite) |
| Evals | `Eval` asks an agent a fixed set of questions, checks each answer or tool call, and reports the score, see [Scoring answers](guides/testing.md#scoring-answers) |
| Storage written elsewhere | `Storage` is three required methods over public types, so a third-party crate implements it with no change here, and `freyja::testing::storage_conformance` checks it, and may cut anywhere it likes, because the repair pass drops both halves of a pair the cut separated |
| Embeddings and search by meaning | `Client::embed` turns text into vectors on OpenAI-compatible endpoints and Gemini, and Anthropic refuses it with `UnsupportedCapability`. An `Index` searches texts by meaning, in memory or in any `VectorStore`, such as the `freyja-sqlx` crate's `SqliteVectorStore` for SQLite or `PgVectorStore` for Postgres with pgvector, `Index::search_hybrid` mixes in a search by words, for codes and names meaning misses, and `Index::into_tool` hands that search to an agent. See [Embeddings](guides/embeddings.md) and [Retrieval](guides/retrieval.md) |
| Skills | `Agent::skill` and `Agent::skills` add `SKILL.md` folders you name, and the model reads one when a task needs it. Nothing is searched for or run. See [Agent skills](recipes/agent-skills.md) |
| Tools from MCP servers | The `freyja-mcp` crate connects to a server over stdio or Streamable HTTP and hands its tools to an agent, with guards and hooks applying as they do to any tool. `Mcp::server` serves your own tools to any MCP client. See [MCP servers](guides/mcp.md) |

The round trip is the load-bearing feature. A model asks for a function, you run it, you feed the result back, and it continues. [Building an agent](building-an-agent.md) is the tutorial and [Agents](guides/agents.md) the guide. [Agent harness](recipes/agent-harness.md) combines approval, limits and continuing after a crash in one program.

### Reaching providers

| | |
|---|---|
| Built-in | OpenAI, Google Gemini, Anthropic |
| Wire dialects | Four, including the format most third-party vendors copy |
| Any other endpoint | One `Client::new` call, no code change |
| Non-conventional URLs | `path` replaces the dialect's path, `query` pins parameters on every request |
| Credentials in the URL | `Auth::Query` for an endpoint that takes its key as `?key=`, kept out of `url()`, as is any `secret_query` value |
| Local runtimes | Yes, no credentials required |

Built-in means Freyja ships and tests the URL and default model. It does not mean the others are second class: DeepSeek, Groq, OpenRouter, Ollama, and a long tail of others work through [Custom providers](providers/custom.md) with the same code paths.

### Operational

| | |
|---|---|
| Connection pooling | One HTTP client per `Client`, reused |
| Timeouts | 120 seconds of inactivity by default, or supply your own HTTP client |
| Errors | Classified by cause, each attributed to the endpoint that failed |
| Retrying a failed call | `Retry` tries it again, deciding with `is_retryable()` and waiting the endpoint's own `Retry-After`, clamped to `error::MAX_RETRY_AFTER`. See [Handling outages](guides/outages.md) |
| A second model when the first is down | `Fallback::new(primary, backup)` falls over on a rate limit, a server error, a dropped connection, an unreachable endpoint or a spent quota. See [Handling outages](guides/outages.md) |
| Half price for work that can wait | `Client::submit_batch` sends a batch to OpenAI or Anthropic, `batch` and `batch_results` read it back within 24 hours |
| Untrusted endpoints | A redirect is followed only within one origin, and body, stream, frame, `Retry-After` and tool fan-out all have ceilings |
| Credential safety | `Debug` redacts the API key, `secret_header` and `secret_query` extend that to a second credential in `Debug`, error messages and `url()`, and every credential header goes out marked sensitive |
| Dependencies | `reqwest`, `serde`, `serde_json`, `schemars`, and `freyja-macros` |

## What does not exist yet

Be sure none of these is on your critical path before adopting.

| | Status | Workaround |
|---|---|---|
| **Per-tool timeouts** | Out of scope, deliberately | Racing a call against a clock needs a timer, and Freyja depends on no runtime. A wrapper tool that holds the inner one and applies your runtime's timeout gets there in a dozen lines, for a tool you did not write as much as one you did. The [`Tool`](https://docs.rs/freyja/latest/freyja/trait.Tool.html) documentation has the whole implementation. |
| **Capability tables** | Not planned | `Client::check` answers the same question by running the conversion, so there is nothing to keep in sync. It needs a request in hand, which a table would not. |

## Per-provider gaps

Capability coverage is not uniform, and Freyja refuses rather than pretending.

| Capability | OpenAI | Gemini | Anthropic | Chat Completions |
|---|---|---|---|---|
| `tool_choice` | Yes | Yes | Yes | Yes |
| `reasoning_effort` | Yes | Yes | Yes | Yes |
| `response_format` | Yes | Yes | Schema only | Yes |
| `previous_response_id` | Yes | Yes | **No** | **No** |
| `metadata` | Yes | Yes | Yes | Yes |

A **No** means `UnsupportedCapability` before any network call, so you find out immediately rather than getting an answer that ignored you. Each provider page has the full table.

A **Yes** means Freyja can express it, not that every model will accept every value. Only the dialect is known here; the endpoint and the model are not. `reasoning_effort` is the clearest case, OpenAI's Responses API takes `Max` and its Chat Completions API does not, on the same model, and both arrive as the vendor's own `BadRequest` rather than as a refusal from Freyja.

The table has no middle column for "carries it but the endpoint says no", deliberately. Gemini rejects three `thinking_level` values and rejects `labels` outright; both fields exist, so both requests are sent and the endpoint answers. Freyja refuses a field only when the format has nowhere to put it, anything narrower is a claim about a deployment on a given day. See [Gemini](providers/gemini.md#reasoning-effort-is-nested-and-half-of-it-is-rejected).

## Verification status

Freyja distinguishes "the tests pass" from "a real vendor accepted it", because the two came apart once already and cost three bugs.

| Endpoint | Live tool round trip |
|---|---|
| OpenAI | Yes |
| Gemini | Yes |
| Anthropic | Yes |
| A Chat Completions endpoint (DeepSeek) | Yes |

Beyond text and tool calling, coverage is uneven and worth reading closely.

| Capability | Live coverage |
|---|---|
| Reasoning effort | OpenAI, both dialects, every level; Gemini, all six levels; Anthropic, all six levels on `claude-opus-5` |
| Chat Completions token cap | Both spellings |
| Structured output | OpenAI and Gemini: nested struct, enum, `Option`, `Vec`, through `generate_as`. OpenAI, Gemini and Anthropic: a nested struct with `Option` and `u32`, through `Agent::response_format` and `Run::parse`, with a strict tool on Anthropic |
| Streaming, text | All four dialects, deltas, usage on `Done`, and `into_response` parity |
| Streaming, tool calls | All four dialects: a forced call streamed with its arguments joined, on OpenAI, Gemini, Anthropic and a Chat Completions endpoint (DeepSeek) |
| Images | An `image_url` part accepted live on OpenAI Chat Completions, on every role. Not exercised on the other three |

The Anthropic dialect's first live runs went through a compatible endpoint, which covers the wire format and not the vendor. Structured output, reasoning effort and streamed tool calls have since run against Anthropic's own API. Streamed tool calls are the part of streaming most likely to differ between vendors, since that is where fragments are joined, and the live run on OpenAI found its pending calls reported as `completed`, which Freyja now reports as `RequiresAction`.

That unevenness is not incidental. Sending Gemini a `temperature` was rejected outright until it was tried, and the offline tests had asserted the wrong shape for as long as they existed. Each dialect's streaming frames are taken from the vendor's own documentation and tested against recorded fixtures, including a test per dialect asserting that a drained stream matches what `generate` builds from the same turn.
