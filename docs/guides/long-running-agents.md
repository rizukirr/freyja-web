---
description: "Run an agent for hundreds of steps: continue after a failure, keep its requests inside the context limit, and send it messages while it works."
---

# Long-running agents

An agent that fixes a bug or works through a folder of files can make hundreds of model calls for one message. Over a run that long, a request will fail sooner or later, the context fills up, and you will think of something you forgot to say. This guide covers what Freyja has for each, and they all work together.

```rust
use freyja::{Agent, Client, Decision, Preset, JsonlStorage, Summarizer};

let client = Client::from_preset(Preset::Anthropic);
let summarizer = Summarizer::new(client.clone());

let agent = Agent::new(client)
    .tool(read_file)
    .max_turns(200)
    .tool_output_limit(40_000)
    .old_tool_output_limit(5, 1_000)
    .summarize_at(150_000, summarizer);

let mut chat = agent.conversation(JsonlStorage::open("task.jsonl")?);
let run = if chat.unfinished().await? {
    chat.resume(|_call| Decision::Allow).await?
} else {
    chat.send("Find out why the import job is slow").await?
};
println!("{}", run.answer);
```

`read_file` stands for a tool of your own, written with [`#[tool]`](../reference/tools.md). Run this program again after a crash and it carries on from its last finished step. The example calls a real provider, so it needs a key and network access.

Raise `max_turns` for work like this. The default is ten model calls.

## Continue after a failure

A run saves each step as it finishes. Your message is stored with the model's first reply, every reply is stored before its tools run, and the results of a turn's tools are stored before the next model call. When a later request fails or the process dies, the finished steps are already in storage.

`resume` continues from the last of them, and tools whose results were saved do not run again. It continues a run that:

- failed with an `Err` after its first model call
- was cut off because the process died
- stopped at its turn limit or its budget
- is waiting for [human approval](human-approval.md)

`unfinished().await?` says whether there is anything to continue. `resume` returns an error when there is not.

Call `resume` after a failure, not `send`. Sending the same message again adds it a second time, and the agent may repeat its work. The one exception is a run whose first model call failed. It stored nothing, `unfinished` is false, and sending the message again is right.

### Calls that were cut off

A process can die while a tool runs. The call is in storage with no result, and nobody knows whether the tool did its work. `resume` asks your closure about each such call. `Decision::Allow` runs it, possibly for the second time, so a tool that pays, sends or deletes should be safe to repeat.

The closure is also asked about calls your guard paused with `Decision::Ask`. Returning `Allow` for everything, as the example does, approves those too. If your guard asks, show `chat.pending().await?` to a person and decide call by call.

Each resume is a new run with its own turn limit and token budget. To cap all of them together, share a [`Budget`](cost.md#a-budget-for-a-whole-request).

## Shorten tool output

Every request of a run carries every tool output so far, so one large file or fifty ordinary ones can fill the context. Two settings shorten what the model sees:

| Setting | Effect |
|---|---|
| `tool_output_limit(bytes)` | Sends at most this many bytes of each output |
| `old_tool_output_limit(keep, bytes)` | Sends at most this many bytes of each output older than the newest `keep` turns that ran tools |

The model gets the start and the end of a long output, around a note:

```text
[... 163840 bytes of this tool output left out ...]
```

English text is about four bytes a token, so 40,000 bytes is roughly 10,000 tokens. Both settings are off until you set them. The newest turn is never treated as old, because the model has not read it yet. A [skill](../recipes/agent-skills.md#a-skill-stays-for-the-whole-conversation) is never shortened.

Storage keeps the whole output, and `AgentEvent::ToolResult` and the `after_tool` hook receive it whole.

Shortening old output costs some prompt caching. Each turn makes one more output old, so the provider reads the request again at full price from that point on.

## Summarize older steps

`summarize_at(tokens, summarizer)` replaces the older steps of a run with a summary before a request reaches `tokens`. It is checked before every model call, so a run that grows past the limit is summarized while it works.

Set `tokens` below the model's context limit, with room for one reply and one turn's tool output. For a model with a 200,000 token limit, 150,000 is a reasonable start. Freyja does not know each model's limit, so you give it.

The model still sees these as they are:

- the system instruction
- your latest message
- the newest steps, about half of `tokens`

Earlier messages of yours are covered by the summary. A message you send during the run becomes the latest one, so the task you started with may then reach the model only through the summary.

Each summary is one extra model call. Its tokens count in `run.usage` and against every budget, and the summarizer can use a cheaper model:

```rust
let summarizer = Summarizer::new(client.clone()).model("a-cheaper-model");
```

If a summary fails, the request is sent without one, and the next call tries again. Storage keeps every step, and keeps the summary too if it has a [state slot](../reference/storage.md#the-state-slot), so a later `send` or `resume` uses it again.

### This or a memory

[`Window::summarize`](memory.md#summarizing-what-the-window-drops) is a memory. It decides what a run starts from, once, when you call `send`. `summarize_at` works between the model calls of a run. Use the window for a long chat with short runs, and `summarize_at` when a single run is long.

With both set, the memory decides what each run starts from, and a summary made by `summarize_at` lasts for that run. `Conversation::summary` returns the memory's summary only.

## Send messages while it runs

`Conversation::inbox` returns an `Inbox`, a handle that talks to the conversation from another task. Take it before you start the run.

```rust
let mut chat = agent.conversation(JsonlStorage::open("task.jsonl")?);
let inbox = chat.inbox();
let running = tokio::spawn(async move { chat.send("Fix the failing test").await });

inbox.send("The bug is in the parser, leave the lexer alone");
inbox.follow_up("Now write the changelog entry");

println!("{}", running.await??.answer);
```

| Method | When the agent gets the message |
|---|---|
| `send(message)` | With its next model call, after the tools already running finish |
| `follow_up(message)` | When it would stop with an answer, one message at a time |
| `take()` | Never. Returns the messages not delivered yet, and empties the inbox |

Nothing in progress is cut off. To stop a run, use [`Cancel`](agents.md#stopping-a-request).

A delivered message is stored before the model sees it, so `resume` still has it. One that was not delivered when the run ended stays in the inbox, and the next `send` delivers it first. The inbox lives in the process, so undelivered messages are lost when the process ends.

`run.answer` is the answer to the last message delivered. The earlier answers are in storage. `Agent::ask` and an agent used as a tool have no inbox.

## Show what it is doing

With `.stream(on_event)`, `AgentEvent::ToolStart` arrives as each tool starts and `AgentEvent::ToolResult` as soon as it finishes. See [Streaming answers](streaming.md#showing-what-the-agent-is-doing).

## See also

- [Agent harness](../recipes/agent-harness.md) for a small program that puts these parts together
- [Conversations](conversations.md) for what is stored and when
- [Handling outages](outages.md) for `Retry` and `Fallback`, which repeat one failed call without ending the run
- [Controlling cost](cost.md) for budgets
- [Human approval](human-approval.md) for pausing before a tool runs
- [Keeping agents safe](../design/safety.md) before you let an agent run on its own
