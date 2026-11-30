# Building an agent

An agent is a model that can act. You give it functions, it decides when to call them, you run them, it uses the results. This page builds one end to end.

Everything here runs. `examples/agent.rs` is the finished version, and `cargo run --example agent` executes it.

## The shape of it

![Sequence diagram showing the agent tool loop between Your code and Model, with tool execution staying local](/img/diagrams/agent-tool-loop.svg)

The model never runs anything. It asks, the agent executes your tool in your process, and the agent reports back. That boundary is the whole security model: nothing happens that your code did not register.

## Step 1: declare the tool

`#[tool]` turns a typed function into a value implementing `Tool`. The function name becomes the model-visible name, its parameters become a JSON Schema, and its return value is sent back as text when it is a string and as JSON otherwise.

```rust
use freyja::{Agent, tool};

#[tool(
    description = "adds two numbers together; use this instead of doing arithmetic yourself",
    strict = true
)]
fn add(a: i64, b: i64) -> i64 {
    a + b
}

let agent = Agent::new(client).tool(add).max_turns(5);
```

**The description is a prompt, not a comment.** It is the only thing the model reads when deciding whether this tool applies. Write it for the model. Say when to call it, not just what it does: "adds two numbers together" is weaker than "adds two numbers together; use this instead of doing arithmetic yourself".

`strict` defaults to `false`. With `strict = true`, Freyja also rewrites the generated schema into the strict subset accepted by providers that enforce it.

The macro accepts free functions with explicit parameter types and simple identifier parameters, sync or `async fn`. Methods, generics, and destructuring patterns are rejected at compile time. Parameter types must support `Deserialize` and `JsonSchema`; the return type must support `Serialize`.

## Step 2: run it

`Agent` runs the loop for you. It sends the request, runs every tool the model asks for, sends the results back, and repeats until the model answers or `max_turns` stops it. The code is under [Agent runs this loop for you](#agent-runs-this-loop-for-you). To write the loop by hand, with the dispatch, the assistant turn that must go back whole and the bound on rounds, see [Calling the model directly](calling-the-model-directly.md#your-own-tool-loop).

## Things that will bite you

### `ToolChoice::Required` inside a loop

It forces a tool call on **every** round, so the model can never produce a final answer, and the loop runs until your bound stops it. Use it for a single forced extraction. Use `Auto`, or leave it unset, for anything that loops.

### Growing transcripts

Every tool result becomes part of the prompt on the next round, and is billed as input tokens on every round after that. A verbose tool is a recurring cost, not a one-time one. Return what the model needs and nothing more.

Trimming what a tool returns bounds the cost of one round. It does not bound the conversation, which grows until the provider rejects it outright. `Agent::conversation(storage)` always takes a backend, `InMemoryStorage::new()` for one held in this process, `JsonlStorage::open(path)` for one held in a file, or a backend of your own, and `Agent::memory` bounds what reaches the model each turn, and the backend keeps every turn whichever memory is set. `Window::last` keeps pinned turns and the most recent turns. A tool that occasionally returns something large is what a group window handles badly, since one oversized group still counts as one group: `Window::tokens` bounds by an estimated token budget instead, so a group's size affects whether it survives the cut. Either window can summarize what it drops instead of losing it, with `Window::summarize`, at the cost of one extra model call per summary. `Conversation::summary` returns the summary and `Conversation::compact` makes one on demand. See [Storage](reference/storage.md).

### A timeout only bounds a tool that awaits

Freyja has no per-tool budget, deliberately: a timer belongs to a runtime, and Freyja depends on none. You add one by wrapping the tool in another tool that applies your runtime's timeout, which the [`Tool`](https://docs.rs/freyja/latest/freyja/trait.Tool.html) documentation spells out. What the wrapper cannot do is interrupt work that never yields. A timeout fires only when the inner future returns to the executor, so a tool that blocks the thread runs to completion past its budget and starves its siblings while it does, because concurrent dispatch drives them all on one task.

## Making it real

The loop above is the skeleton. Three things separate it from something you would deploy.

**Handle errors by kind.** `ask` and `send` return the `freyja::Error` of the call that failed, and not every failure is worth retrying. `Http` and an `Api` with 429 or 5xx are transient; `UnsupportedCapability` and `InvalidRequest` never succeed on retry. See [Errors](reference/errors.md).

**Watch `run.stop`, not just the answer.** A run can end `Incomplete` because it hit the token cap, `Refused`, or `MaxTurns` before the model settled. All are `Ok`, because the call succeeded. See [Responses](reference/responses.md).

**Persist the transcript if the conversation outlives the process.** `Message` is `Serialize` and `Deserialize`, so a `Vec<Message>` goes to disk or a database and comes back without a conversion layer. Keep the reasoning parts when you do. They are part of the transcript, not decoration. With `Agent`, `JsonlStorage::open(path)` does this for you, in a file a later process reopens. See [Storage](reference/storage.md#jsonlstorage-keeps-the-conversation-in-a-file).

## Agent runs this loop for you

The bound, the tool dispatch, sending results back and watching the status are what `Agent` does on your behalf, and it dispatches parallel tool calls concurrently rather than one at a time, up to eight at once. How many a turn requests is the model's choice, and a tool holding a socket or a file handle turns that choice into pressure on your process, so the loop staggers them. Nothing is refused: calls past the limit wait for a slot and answer in the order they were requested. `Agent::new` takes any `Model`, and a `Client` is one. To see or change what happens between turns, [write the loop by hand](calling-the-model-directly.md#your-own-tool-loop).

```rust
let agent = Agent::new(client)
    .model("gpt-4o")
    .temperature(0.2)
    .tool(add)
    .max_turns(5);

let mut chat = agent.conversation(InMemoryStorage::new());
let run = chat.send("What is 20 + 22?").await?;

println!("{}", run.answer);
```

Model and sampling settings live on the builder alongside the tools. The transcript does not: it is held by whatever `Storage` you pass to `conversation`, which is why there is no way to put messages into an agent's configuration.

A guard goes on the same builder. `.guard(|call, _cx| ...)` is consulted before every call, with a `ToolCall` that carries the call's `id`, `name` and raw JSON `arguments`, and returning `Decision::Deny(reason)` sends the model `denied: {reason}` instead of running the tool, which is how you keep a tool registered for the cases it is meant for while refusing the rest. See [Refusing a call](reference/tools.md#refusing-a-call).

```rust
let agent = Agent::new(client)
    .tool(add)
    .guard(|call: &ToolCall, _cx: &Context| match call.name.as_str() {
        "add" => Decision::Deny("arithmetic is off limits".to_string()),
        _ => Decision::Allow,
    })
    .max_turns(5);
```

A hook goes on the same builder. `.hook(...)` takes a `Hook`, which sees every model call and tool call and can end the run by returning `Flow::Stop(reason)`, after which `run.stop` is `StopReason::Stopped(reason)`. Every method has a default that returns `Flow::Continue`, so a hook implements only what it needs. Methods are synchronous, so a hook that must do I/O hands the work to a channel or a task. This one prints each tool call's name and elapsed time:

```rust
struct Timing;

impl Hook for Timing {
    fn after_tool(&self, call: &ToolCall, _output: &str, elapsed: Duration, _cx: &Context) -> Flow {
        println!("{} took {elapsed:?}", call.name);
        Flow::Continue
    }
}
```

This one stops once the tokens it has seen pass a budget. The hook is shared by every run of the agent, so the count covers all of them:

```rust
struct Budget {
    limit: u64,
    used: AtomicU64,
}

impl Hook for Budget {
    fn after_model(&self, response: &GenerateResponse, _elapsed: Duration, _cx: &Context) -> Flow {
        let tokens = response.usage.as_ref().map_or(0, |usage| usage.total_tokens);
        if self.used.fetch_add(tokens, Ordering::Relaxed) + tokens > self.limit {
            return Flow::Stop("token budget spent".to_string());
        }
        Flow::Continue
    }
}

let agent = Agent::new(client)
    .tool(add)
    .hook(Timing)
    .hook(Budget { limit: 50_000, used: AtomicU64::new(0) })
    .max_turns(5);
```

`run.stop` tells you why the loop ended, `Answered`, `MaxTurns`, `Refused`, `Incomplete`, `Failed`, `Stopped` by a hook, `OverBudget`, `Paused` while a call waits for a person, or `HandedOff` when a team hits its handoff limit, and `Conversation::send`, reached through `Agent::conversation`, wraps the same loop with the transcript held in a `Storage` backend instead of a vector you own, for a multi-turn conversation. See `examples/agent.rs`.

`.token_budget(n)` on the builder bounds what one run spends. After each model call the agent adds that call's `total_tokens` to the run's sum, and once the sum reaches `n` the run ends with `StopReason::OverBudget` before any requested tool runs. A provider that reports no usage counts as zero, and each run, including each message of a conversation, starts from zero. `run.usage` holds the sum either way, so the cost of a run is `run.usage` times your provider's prices.

Freyja ships one hook, `Tracing`, behind the `tracing` feature (`freyja = { version = "0.6", features = ["tracing"] }`). It emits one `INFO` event with target `freyja` per model call and per tool call, with durations and token counts, and with no message content unless `.with_content()` is set. Its source, `src/agent/tracing.rs`, is a complete hook to read before writing one.

```rust
let agent = Agent::new(client).hook(freyja::Tracing::new());
```

The same feature puts every run inside a `run` span with target `freyja`, whether or not the hook is installed. The hook's events nest under it, so the calls of two runs happening at once stay apart. When the run ends the span records `stop`, `turns`, `input_tokens`, `output_tokens` and `total_tokens`, or `error` if the run failed.

### Streaming the loop

`send_streaming` runs the same loop with every request streamed, and hands each event to a callback as it arrives. Text, reasoning and tool calls come through as `AgentEvent::Model(StreamEvent)`, exactly as [`Client::stream` yields them](calling-the-model-directly.md#streaming-events). Each tool's output comes through as `AgentEvent::ToolResult` once the turn's calls have finished, before it goes back to the model.

```rust
let mut chat = agent.conversation(InMemoryStorage::new());
let run = chat
    .send_streaming("What is 20 + 22?", |event| match event {
        AgentEvent::Model(StreamEvent::TextDelta(text)) => print!("{text}"),
        AgentEvent::Model(StreamEvent::ToolCall { name, .. }) => println!("[calling {name}]"),
        AgentEvent::ToolResult { name, output, .. } => println!("[{name}: {output}]"),
        _ => {}
    })
    .await?;
```

It returns the same `Run` and stores the same turns `send` would. `send_streaming_with` takes a `Context`, as `send_with` does.

## Asking a person first

A guard can return `Decision::Ask` instead of `Allow` or `Deny`. The run then ends with `StopReason::Paused` before any tool of that turn runs, including the calls the guard allowed.

```rust
let agent = Agent::new(client)
    .tool(send_email)
    .guard(|call, _cx| match call.name.as_str() {
        "send_email" => Decision::Ask,
        _ => Decision::Allow,
    });

let mut chat = agent.conversation(JsonlStorage::open("chat.jsonl")?);
let run = chat.send("Email the report to Sam").await?;

if run.stop == StopReason::Paused {
    for call in chat.pending().await? {
        println!("{} wants to run with {}", call.name, call.arguments);
    }
}

// Later, even after a restart, with the same file:
let run = chat.resume(|_call| Decision::Allow).await?;
println!("{}", run.answer);
```

`pending()` reads the waiting calls from storage, so it works in a new process that reopens the same `JsonlStorage` file or database. `resume` asks your closure about each of those calls that the guard does not deny. `Allow` runs the call and `Deny(reason)` tells the model why not. If the closure returns `Ask` for any call, nothing runs and the run pauses again, so you can keep waiting.

Results are saved before the next model call, so a call that ran is not run twice when that request fails. A process that dies while a tool runs can still run it again on the next resume, so a tool with a side effect should be safe to repeat.

Each `resume` is a new run, with its own turn limit and token budget. Sending a new message with `send` instead abandons the waiting calls. A run that a hook or the token budget stopped before its tools ran leaves its calls waiting too, and `resume` settles those the same way.

`Agent::ask` keeps no history, so a paused `ask` cannot be resumed. Use a conversation. A sub-agent that pauses does not pause its caller: the calling model reads an `error:` result, as for any inner run that does not answer.

## Handing off to another agent

`Team` is a set of named agents that pass one conversation between them. Where `into_tool` lends work to another agent and takes the result back, a handoff gives the conversation itself to the next agent, which answers the user directly.

```rust
let desk = Agent::new(client.clone()).system("You greet people and route them.");
let billing = Agent::new(client).system("You handle invoices and refunds.").tool(refund);

let team = Team::new()
    .agent("desk", "Greets people and answers general questions", desk)
    .agent("billing", "Handles invoices, charges and refunds", billing);

let mut chat = team.conversation("desk", storage);
let run = chat.send("I was charged twice").await?;
println!("{}: {}", run.agent.unwrap_or_default(), run.answer);
```

Each member gets one tool per other member, named `transfer_to_<name>`, that takes no arguments. The description you gave `Team::agent` is what the other members read when they decide whether to hand over. Names may hold only letters, digits, `_` and `-`. `Team::agent` panics on an empty, invalid or repeated name, and `Team::conversation` panics when the start is not a member.

When a member calls a transfer tool, the turn's other tool calls still run. The named member then continues the same `send` on the full history, under its own system prompt and its own tools. The user gets one `Run` back, and `run.agent` names the member that gave the final answer. Outside a team `run.agent` is `None`.

The new member sees every message so far, including the earlier member's tool calls and results, even for tools it does not have itself. The new agent's history keeps the calls the previous agent made, including to tools the new agent does not have, and OpenAI, Anthropic and Gemini were each checked to accept that.

Later messages go to the member last handed to. Freyja reads that from the stored transcript, so a conversation reopened on the same storage after a restart carries on with the same member. A transfer counts only when its call has the result `transferred to <name>`.

A guard sees a transfer like any other call. `Decision::Deny` keeps the conversation with the current member, which reads the denial and carries on. `Decision::Ask` pauses the run before any tool of that turn runs, as in [Asking a person first](#asking-a-person-first), and `resume` does the handoff once the call is allowed.

`run.usage` and `run.turns` sum every member that ran in the send. A `token_budget` belongs to each member's own agent and applies to its own stretch of the send, which starts from zero, so the sum can pass any one member's budget.

`send_streaming` reports each handoff as `AgentEvent::Handoff { from, to }` just before the new member starts.

```rust
let run = chat
    .send_streaming("I was charged twice", |event| match event {
        AgentEvent::Handoff { from, to } => println!("[{from} -> {to}]"),
        AgentEvent::Model(StreamEvent::TextDelta(text)) => print!("{text}"),
        _ => {}
    })
    .await?;
```

One send makes at most three handoffs, which stops two members from passing a conversation back and forth. If the last member also asks to hand over, the run ends with `StopReason::HandedOff(name)` and `run.agent` is the member that asked. The next message goes to `name`.

## An agent as a tool

`Agent::into_tool` turns an agent into a tool another agent can call, for work that is better done by a model with its own prompt and its own tools.

```rust
let researcher = Agent::new(client.clone())
    .system("You research one question and report what you found.")
    .tool(search)
    .token_budget(5_000)
    .into_tool("research", "Researches a question and returns the findings");

let agent = Agent::new(client)
    .tool(researcher)
    .token_budget(20_000);

let run = agent.ask("What changed in the last Rust release?").await?;
println!("{} ({} tokens)", run.answer, run.usage.total_tokens);
```

The calling model passes one `task` string. Each call starts fresh with no history, so the inner agent sees nothing of the outer conversation and remembers nothing between calls.

Only the inner agent's answer goes back to the calling model. If the inner run ends any other way than answering, or fails with an error, the calling model reads an `error:` result and its own run carries on.

The inner tokens count in `run.usage` and against the outer `token_budget`. The outer agent checks its budget after each of its own model calls and again after a turn's tools, so it makes no further model call once over. It does not cut an inner run short, so the total can pass the budget by whatever the inner runs of that turn spend, and several calls in one turn run at the same time. Give the inner agent its own `token_budget` to bound each one. An inner run that fails with an error is not counted.

The outer guard and hooks see only the one call to the agent tool, not the inner agent's tool calls. To guard those, set the guard on the inner agent. See [Reporting tokens](reference/tools.md#reporting-tokens) for how a tool reports its usage.

## Next

| | |
|---|---|
| Every builder method on the request | [Requests](reference/requests.md) |
| Roles, content parts, transcripts | [Messages](reference/messages.md) |
| Tool types in full | [Tools](reference/tools.md) |
| Reading responses, statuses, usage | [Responses](reference/responses.md) |
| Which errors are worth retrying | [Errors](reference/errors.md) |
| Writing the loop by hand | [Calling the model directly](calling-the-model-directly.md#your-own-tool-loop) |
