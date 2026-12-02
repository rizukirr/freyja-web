# Testing

Testing an agent should not need a key, the network or money. `freyja::testing` holds a scripted model that answers from a list you write, a recorder that turns one real run into such a list, and a conformance check for storage backends. Each runs under any async runtime, and the examples below use `tokio`.

## A scripted model

`ScriptedModel` implements `Model`, so an agent takes it where it would take a `Client`. Each call to the model returns the next response in the script, and `requests()` returns every request it received, in order.

```rust
use freyja::testing::ScriptedModel;
use freyja::{Agent, tool};
use serde_json::json;
use std::sync::Arc;

#[tool(description = "adds two numbers together")]
fn add(a: i64, b: i64) -> i64 {
    a + b
}

#[tokio::test]
async fn the_agent_adds() {
    let model = Arc::new(
        ScriptedModel::new()
            .tool_call("add", json!({"a": 1, "b": 2}))
            .text("3"),
    );
    let run = Agent::new(model.clone()).tool(add).ask("add 1 and 2").await.unwrap();

    assert_eq!(run.answer, "3");
    assert_eq!(model.requests().len(), 2);
}
```

`Agent::new` takes the model by value, so wrap it in an `Arc` and clone the handle to read `requests()` after the run. `text` adds a completed answer. `tool_call` adds a response that asks for one call to the named tool, with an id unique within the script. The second request in the example carries the tool result, so a test can assert on what the model was shown:

```rust
let second = &model.requests()[1];
assert!(format!("{:?}", second.messages).contains("3"));
```

A call after the script runs out returns `Error::InvalidResponse`, which a test that scripted too little will see as a failed run. Streaming replays each response through the default `Model::stream`, so a streaming send answers the same as a plain one.

## Custom responses

`respond` adds any response shape the other builders do not cover, such as token usage, a cut-off answer or parallel tool calls. Build it with `GenerateResponse::new` and set the public fields you care about. `Usage::new` fills `total_tokens` from the other two counts.

```rust
use freyja::{GenerateResponse, OutputContent, ResponseStatus, Usage};

let mut response = GenerateResponse::new(
    ResponseStatus::Completed,
    vec![OutputContent::Text("hi".into())],
);
response.usage = Some(Usage::new(10, 2));

let run = Agent::new(ScriptedModel::new().respond(response))
    .ask("hi")
    .await?;
assert_eq!(run.usage.total_tokens, 12);
```

This is how a test exercises a token budget, a run that ends on `ResponseStatus::Incomplete`, or a status the real provider rarely produces.

## Testing tools, guards and hooks

A tool made with `#[tool]` is a plain function, so a unit test can call it directly. A test through the agent shows what the model would see, including how a failure reaches it as text.

A guard is a function from a `ToolCall` and a `Context` to a `Decision`. `ToolCall::new` builds the call, so the guard is tested with no model at all:

```rust
use freyja::{Context, Decision, ToolCall};

fn guard(call: &ToolCall, _cx: &Context) -> Decision {
    if call.name == "add" && call.arguments.contains("99") {
        Decision::Deny("99 is off limits".into())
    } else {
        Decision::Allow
    }
}

#[test]
fn the_guard_refuses_ninety_nine() {
    let call = ToolCall::new("c1", "add", r#"{"a":99,"b":1}"#);
    assert_eq!(guard(&call, &Context::new()), Decision::Deny("99 is off limits".into()));
}
```

The same guard checked through a run proves the denial reaches the model as a tool result and the tool never runs:

```rust
let model = Arc::new(
    ScriptedModel::new()
        .tool_call("add", json!({"a": 99, "b": 1}))
        .text("refused"),
);
let run = Agent::new(model.clone()).tool(add).guard(guard).ask("add").await?;

assert_eq!(run.answer, "refused");
assert!(format!("{:?}", model.requests()[1].messages).contains("99 is off limits"));
```

A hook is tested the same two ways. Its methods take the call and a `Context`, so a test calls one directly and compares the `Flow`, or runs it in an agent and reads `Run::stop`:

```rust
use freyja::{Flow, Hook, StopReason};

struct Stopper;

impl Hook for Stopper {
    fn before_tool(&self, call: &ToolCall, _cx: &Context) -> Flow {
        if call.name == "add" { Flow::Stop("no adding".into()) } else { Flow::Continue }
    }
}

let call = ToolCall::new("c1", "add", "{}");
assert_eq!(Stopper.before_tool(&call, &Context::new()), Flow::Stop("no adding".into()));

let model = ScriptedModel::new().tool_call("add", json!({"a": 1, "b": 2})).text("x");
let run = Agent::new(model).tool(add).hook(Stopper).ask("go").await?;
assert_eq!(run.stop, StopReason::Stopped("no adding".into()));
```

## Recording a real run

`Recorder` wraps a model and keeps a copy of every response it returns. Run the agent once against the real provider, save what the model answered, and replay the file in tests. The recording step needs a key and the network. The replay needs neither.

```rust
use freyja::testing::{Recorder, ScriptedModel};
use freyja::{Client, EndpointPreset};
use std::sync::Arc;

// Once, against the real provider.
let model = Arc::new(Recorder::new(Client::from_env(EndpointPreset::OpenAi)?));
Agent::new(model.clone()).tool(add).ask("add 1 and 2").await?;
model.save("tests/fixtures/add.jsonl")?;

// In the test, from then on.
let model = ScriptedModel::replay("tests/fixtures/add.jsonl")?;
let run = Agent::new(model).tool(add).ask("add 1 and 2").await?;
```

The file is JSON Lines. The first line is the header `{"freyja_recording":1}`, and each later line is one serialized `GenerateResponse`, in the order the model answered. `ScriptedModel::replay` fails with `InvalidData`, naming the line, when the header is missing or a line is not a response.

Only answers are saved. Replay hands them out in order whatever the requests are, so a test on a replayed model checks the agent's behaviour and not the prompts it sent. A call that failed is not saved, and a recorder answers a streaming caller all at once, after the whole response has arrived. Recorded responses can carry provider metadata, so read a fixture before committing it.

## Checking a storage backend

`freyja::testing::storage_conformance` runs the rules a `Storage` documents against a backend and panics on the first one broken, naming it. Call it from the backend crate's own tests with a function that builds a new, empty backend on each call:

```rust
use freyja::testing::storage_conformance;

#[tokio::test]
async fn my_backend_conforms() {
    storage_conformance(MyBackend::new).await;
}
```

A backend that needs a resource per instance, such as a file or a schema, builds a fresh one in the closure it passes. The rules themselves are on [Implementing Storage](../extending/storage.md).

## Testing a team

A `Team` is tested with one scripted model per member. The first member asks for the `transfer_to_<name>` tool, which each member gets for every other member and which takes no arguments, and the second member answers.

```rust
use freyja::{InMemoryStorage, Team};

let desk = Arc::new(ScriptedModel::new().tool_call("transfer_to_billing", json!({})));
let billing = Arc::new(ScriptedModel::new().text("refunded"));

let team = Team::new()
    .agent("desk", "Greets users and routes them", Agent::new(desk.clone()))
    .agent("billing", "Answers invoice questions", Agent::new(billing.clone()));
let mut chat = team.conversation("desk", InMemoryStorage::new());

let run = chat.send("charged twice").await?;

assert_eq!(run.answer, "refunded");
assert_eq!(run.agent.as_deref(), Some("billing"));
assert_eq!(desk.requests().len(), 1);
```

`Run::agent` names the member that gave the final answer, and each model's `requests()` shows what that member was sent, so a test can check that the second member received the whole history and not the first member's system prompt. A later `send` on the same conversation goes to the member last handed to, so a script for it needs a response for that member only.

## See also

- [Building an agent](../building-an-agent.md) for the loop these tests run
- [Agents](agents.md) and [Conversations](conversations.md) for what a scripted run exercises
- [Memory](memory.md), [Hooks](hooks.md) and [Human approval](human-approval.md) for behaviour worth a scripted test
- [Observability](observability.md) for token counts a scripted response can supply
- [Implementing Model](../extending/model.md), [Implementing Tool](../extending/tool.md) and [Implementing Hook](../extending/hook.md) for testing your own implementations
- [Structured output](structured-output.md) for typed answers, which a scripted model can supply as JSON text
- [Messages and content](../reference/messages.md) for the types a test builds
- [Storage](../reference/storage.md) for the backends `storage_conformance` checks
