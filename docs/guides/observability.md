# Observability

Freyja reports what an agent does through the `tracing` crate and through numbers on the `Run` it returns. This guide covers the events and span it emits, how to see them, and how to count tokens and turn them into cost.

## Turn it on

Tracing sits behind a feature, so a build that does not need it pays nothing.

```toml
freyja = { version = "0.6", features = ["tracing"] }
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

This example calls a real model, so it needs a key and network. With the crate's `env-filter` feature, `fmt::init()` reads `RUST_LOG`, so `RUST_LOG=freyja=info` shows only Freyja's events. For a metrics pipeline or an OpenTelemetry exporter, install the matching subscriber layer instead. The events and the span are the same either way.

## Tokens and cost

### Run usage

Every `Run` has `usage`, the sum across every model call the run made, and `turns`, the number of requests. A provider that reports no usage counts as zero. Tokens that tools spend on models of their own are included, as covered below.

```rust
let run = agent.ask("What is 20 + 22?").await?;
println!("{} in, {} out", run.usage.input_tokens, run.usage.output_tokens);
```

### Token budget

`Agent::token_budget(n)` bounds what one run spends. After each model call the agent adds that call's `total_tokens` to the run's sum, and once the sum reaches `n` the run ends with `StopReason::OverBudget` before any requested tool runs. The answer is that last call's text. Each run starts from zero, so a conversation's second message has the whole budget again.

```rust
let run = agent.token_budget(20_000).ask("Summarise the repo").await?;
if run.stop == StopReason::OverBudget {
    println!("spent {} tokens, stopped early", run.usage.total_tokens);
}
```

The budget is checked again after a turn's tools. When tools take the run over, they have already run and no further model call is made.

### A budget for a whole request

`token_budget` bounds one agent's run. A `Budget` bounds everything a request spends. Make one with `Budget::tokens(n)`, put a clone in the `Context` and send with `send_with`. Clones share one count, so the agent, every helper made with `into_tool`, every team member and every resumed run charge the same budget.

```rust
use freyja::{Budget, Context, StopReason};

let budget = Budget::tokens(50_000);
let mut cx = Context::new();
cx.insert(budget.clone());

let run = chat.send_with("Summarise the repo", &cx).await?;
if run.stop == StopReason::OverBudget {
    println!("spent {} of {} tokens", budget.spent(), budget.limit());
}
```

It differs from `token_budget` in three ways. It is shared, where `token_budget` belongs to one agent and each run starts from zero. It is checked before every model call, so a run that starts with the budget already spent makes no call and returns `OverBudget` with zero turns. And when both are set, the smaller one stops the run.

The limit applies to calls that have not started. A call already in flight finishes and is charged, so the total can pass the limit by what those calls spend, but never by a new call.

Reuse one `Budget` across requests and it becomes a running cap, such as a daily limit per user. It counts `total_tokens`, lives in this process and is not saved to storage. `spent`, `remaining`, `limit` and `is_spent` read the count.

Helpers and members charge themselves. A tool that calls a model itself charges its usage with `Budget::charge`, read from the context:

```rust
if let Some(budget) = cx.get::<Budget>() {
    budget.charge(&usage);
}
```

### Tool tokens

A tool that calls a model of its own spends tokens the agent would not otherwise see. `Tool::call_metered` is the method the agent calls, and it returns a `MeteredFuture`, a boxed future of the result and an `Option<Usage>`. The default runs `call` and reports nothing. A tool that spends tokens overrides it and returns the usage:

```rust
fn call_metered<'a>(&'a self, arguments: &'a str, cx: &'a Context) -> MeteredFuture<'a> {
    Box::pin(async move {
        let (text, usage) = self.ask_inner_model(arguments).await;
        (Ok(text), Some(usage))
    })
}
```

`ask_inner_model` stands for your own code. The agent adds the reported usage to `run.usage` and counts it against `token_budget`. A wrapper around another tool must forward `call_metered` as well as `call`, or the wrapped tool's tokens go uncounted. [`Agent::into_tool`](multi-agent.md#an-agent-as-a-tool) reports its inner run this way. See [Reporting tokens](../reference/tools.md#reporting-tokens).

### Computing cost

Freyja counts tokens and knows no prices, because prices change and differ by provider. Multiply the counts by your provider's current rates:

```rust
use freyja::Usage;

/// Dollars for one run, given a price per million tokens.
fn cost(usage: &Usage, input_per_million: f64, output_per_million: f64) -> f64 {
    usage.input_tokens as f64 / 1e6 * input_per_million
        + usage.output_tokens as f64 / 1e6 * output_per_million
}

let run = agent.ask("What is 20 + 22?").await?;
println!("${:.4}", cost(&run.usage, 2.50, 10.00));
```

The rates above are placeholders. For a cost per user, keep a running total in a hook's `after_model`, keyed by a value read from the `Context`, as [Hooks](hooks.md) shows for counting.

## See also

- [Agents](agents.md) for `Run`, `StopReason` and the builder
- [Hooks](hooks.md) for the trait `Tracing` implements
- [Multi-agent](multi-agent.md) for how inner runs and team members add to usage
- [Tools](../reference/tools.md) for `call_metered`
- [Responses](../reference/responses.md) for `Usage` and statuses
