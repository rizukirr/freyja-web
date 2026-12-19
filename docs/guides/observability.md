---
description: See what a Freyja agent does through the tracing crate and the numbers on each Run, and turn token counts into cost.
---

# Observability

Freyja reports what an agent does through the `tracing` crate and through numbers on the `Run` it returns. This guide covers the events and spans it emits, how to send them to OpenTelemetry, how to see them, and how to count tokens and turn them into cost.

## Turn it on

Tracing sits behind a feature, so a build that does not need it pays nothing.

```toml
freyja = { version = "0.10", features = ["tracing"] }
```

Freyja installs no subscriber. Events go wherever your application's `tracing` subscriber sends them.

## The Tracing hook

`Tracing` is a ready-made [hook](hooks.md) that emits one `INFO` event with target `freyja` per model call and per tool call. It never stops a run. Its source, `src/agent/tracing.rs` in the repository, is a complete hook to read before writing one.

```rust
let agent = Agent::new(client).tool(add).hook(freyja::Tracing::new());
```

A model call event, with message `model call`, has these fields:

| Field | Value |
|---|---|
| `model` | The model name the response reports |
| `status` | The `ResponseStatus`, in debug form |
| `elapsed_ms` | How long the call took |
| `input_tokens`, `output_tokens`, `total_tokens` | Present only when the response carries usage |

A tool call event, with message `tool call`, has these:

| Field | Value |
|---|---|
| `tool` | The tool's name |
| `elapsed_ms` | How long the call took |
| `output_bytes` | The length of the output text |

A call the guard refused is still an event, with the output `denied: <reason>`.

### Content stays out by default

Message text, tool arguments and tool output can hold user data and secrets, so the default events carry none of it. `with_content` adds three fields:

```rust
let agent = Agent::new(client).hook(freyja::Tracing::new().with_content());
```

The model call event gains `text`, the model's output text. The tool call event gains `arguments` and `output`. Turn this on in development, and think before turning it on where logs are retained or shared.

## The run span

With the feature on, every run executes inside a span named `run`, target `freyja`, level `INFO`, whether or not the `Tracing` hook is installed. The hook's events nest under it, so the calls of two runs happening at once stay apart. A streaming run gets a span too, and each message of a conversation is its own run with its own span.

The span starts empty and records its fields when the run ends:

| Field | Recorded when |
|---|---|
| `stop` | The run returned, in debug form, such as `Answered` |
| `turns` | The run returned |
| `input_tokens`, `output_tokens`, `total_tokens` | The run returned |
| `error` | The run failed with an `Error` instead |

Under the run span, each model call runs in a `chat` span and each tool call in an `execute_tool` span, as the next section describes.

## Seeing the events

`tracing-subscriber` is a separate crate you add yourself. It is not part of Freyja. Its `fmt` subscriber prints events to the terminal:

```toml
tracing-subscriber = "0.3"
```

```rust
tracing_subscriber::fmt::init();

let agent = Agent::new(client).tool(add).hook(freyja::Tracing::new());
let run = agent.ask("What is 20 + 22?").await?;
```

This example calls a real model, so it needs a key and network. With the crate's `env-filter` feature, `fmt::init()` reads `RUST_LOG`, so `RUST_LOG=freyja=info` shows only Freyja's events. For a metrics pipeline, install the matching subscriber layer instead. For OpenTelemetry, see the next section.

## OpenTelemetry

The spans follow OpenTelemetry's [semantic conventions for generative AI](https://github.com/open-telemetry/semantic-conventions-genai), so a trace backend shows a run as a tree: the agent at the top, and every model call and tool call under it with its own duration.

```
invoke_agent                      gen_ai.usage.input_tokens=22
├── chat gpt-5.4-mini             gen_ai.usage.input_tokens=10
├── execute_tool lookup_order
└── chat gpt-5.4-mini             gen_ai.usage.input_tokens=12
```

| Span | Name in OpenTelemetry | Attributes |
|---|---|---|
| `run` | `invoke_agent` | `gen_ai.operation.name`, `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens`, and the fields in the table above |
| `chat` | `chat {model}`, or `chat` when the agent does not set `Agent::model` | `gen_ai.operation.name`, `gen_ai.provider.name`, `gen_ai.request.model`, `gen_ai.response.model`, `gen_ai.response.id`, `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens` |
| `execute_tool` | `execute_tool {tool}` | `gen_ai.operation.name`, `gen_ai.tool.name`, `gen_ai.tool.call.id`, `gen_ai.tool.type` |

A `chat` span is of kind client and the others are internal. `gen_ai.provider.name` is the endpoint's name in lower case, and `gcp.gemini` for Gemini. A failed model call marks its span and the run span as errors and sets `error.type` to the HTTP status, or to the kind of failure when there is none. A tool that fails or does not exist marks its span the same way. Message text, tool arguments and tool output are never put on a span.

The conventions are still marked as in development, so attribute names may change in a later release.

### Send spans to a collector

`tracing-opentelemetry` turns the spans into OpenTelemetry spans, and `opentelemetry-otlp` sends them to anything that accepts OTLP over HTTP, such as an OpenTelemetry Collector or Jaeger. Keep the `opentelemetry` crates on the version `tracing-opentelemetry` depends on.

```bash
cargo add freyja --features tracing
cargo add tracing-subscriber tracing-opentelemetry@0.34
cargo add opentelemetry@0.33
cargo add opentelemetry_sdk@0.33 --features trace
cargo add opentelemetry-otlp@0.33 --features http-proto,reqwest-blocking-client,trace
```

```rust
use opentelemetry::trace::TracerProvider as _;
use opentelemetry_sdk::trace::SdkTracerProvider;
use tracing_subscriber::layer::SubscriberExt;
use tracing_subscriber::util::SubscriberInitExt;

let provider = SdkTracerProvider::builder()
    .with_batch_exporter(
        opentelemetry_otlp::SpanExporter::builder()
            .with_http()
            .build()?,
    )
    .build();
tracing_subscriber::registry()
    .with(tracing_opentelemetry::layer().with_tracer(provider.tracer("my-agent")))
    .init();

// Build and run agents as usual. Every run is now a trace.

provider.shutdown()?;
```

The exporter sends to `http://localhost:4318` unless `OTEL_EXPORTER_OTLP_ENDPOINT` says otherwise. Call `shutdown` before the program exits, so the last batch is sent.

The `Tracing` hook is optional here. Without it the spans carry everything above. With it, each span also gets the hook's events.

## Tokens and cost

What a run spent, token budgets, a budget shared across a request, and prices in dollars are in [Controlling cost](cost.md).

## See also

- [Agents](agents.md) for `Run`, `StopReason` and the builder
- [Hooks](hooks.md) for the trait `Tracing` implements
- [Multi-agent](multi-agent.md) for how inner runs and team members add to usage
- [Tools](../reference/tools.md) for `call_metered`
- [Responses](../reference/responses.md) for `Usage` and statuses
