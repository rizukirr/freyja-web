# Observability

Freyja reports what an agent does through the `tracing` crate and through numbers on the `Run` it returns. This guide covers the events and span it emits, how to see them, and how to count tokens and turn them into cost.

## Turn it on

Tracing sits behind a feature, so a build that does not need it pays nothing.

```toml
freyja = { version = "0.7", features = ["tracing"] }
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

`token_budget` bounds one agent's run. A `Budget` bounds everything a request spends. Make one with `Budget::tokens(n)`, put a clone in the `Context` and send with `.context(&cx)`. Clones share one count, so the agent, every helper made with `into_tool`, every team member and every resumed run charge the same budget.

```rust
use freyja::{Budget, Context, StopReason};

let budget = Budget::tokens(50_000);
let mut cx = Context::new();
cx.insert(budget.clone());

let run = chat.send("Summarise the repo").context(&cx).await?;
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

Freyja knows no prices, because they change and differ by provider. A `Cost` takes yours and totals what a request spends in dollars. Give it a default price per million input and output tokens, and an override for each model you use:

```rust
use freyja::{Context, Cost, StopReason};

let cost = Cost::per_million(2.00, 8.00)
    .model("gpt-5-nano", 0.05, 0.40)
    .model("claude-haiku-4-5", 1.00, 5.00)
    .limit(0.50);
let mut cx = Context::new();
cx.insert(cost.clone());

let run = agent.ask("Summarise the repo").context(&cx).await?;
println!("${:.4}", cost.spent());
if run.stop == StopReason::OverBudget {
    eprintln!("hit the $0.50 limit");
}
```

The rates above are placeholders. Use your provider's current price list.

Each model call is priced by the model id the response reports. An override applies to every id that starts with it, so `gpt-5-nano` also prices `gpt-5-nano-2025-08-07`, and when several match, the longest wins. Anything unmatched gets the default price. A helper or a team member on a different model is priced at its own rate.

Like a `Budget`, clones share one total, so the agent, its helpers, team members and resumed runs all add to it. `limit` is optional. Without it, a `Cost` only counts. With it, a run stops with `StopReason::OverBudget` before its next model call once the limit is reached, and a call already in flight finishes and is charged. `spent` and `remaining` read the total, and `is_spent` says whether the limit was reached.

The total is an estimate. Input read from the provider's prompt cache is priced at a tenth of the input rate, and input written to it at a quarter more, which are Anthropic's rates. Reads cost about a tenth on OpenAI and Gemini too, though it varies by model. Gemini reports no writes, and OpenAI does, so if your OpenAI price list charges writes as plain input, use `.cache_rates(0.1, 1.0)`. Both are fractions of the input price. A tool that calls a model itself adds its usage with `cost.charge(model, &usage)`, read from the context.

Reuse one `Cost` across requests and it becomes a running spend per user or per day. It lives in this process and is not saved to storage.

## See also

- [Agents](agents.md) for `Run`, `StopReason` and the builder
- [Hooks](hooks.md) for the trait `Tracing` implements
- [Multi-agent](multi-agent.md) for how inner runs and team members add to usage
- [Tools](../reference/tools.md) for `call_metered`
- [Responses](../reference/responses.md) for `Usage` and statuses
