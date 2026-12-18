---
title: Build a customer support AI agent in Rust
sidebar_label: Customer support agent
description: "Build a customer support AI agent in Rust with Freyja: it answers from help articles, looks up orders, and refunds only after a person approves."
---

# Customer support agent

This recipe builds a small support agent for an online shop. It:

- answers policy questions from your help articles, searching them by meaning and by words
- looks up an order when a customer asks about one
- refunds an order, but only after a person approves
- keeps each conversation in a file, so it carries on after a restart
- scores its own answers over a fixed set of questions

The whole program is about 120 lines, in [`examples/support.rs`](https://github.com/rizukirr/Freyja/blob/main/examples/support.rs).

## Set up

```bash
cargo new support-agent
cd support-agent
cargo add freyja
cargo add tokio --features macros,rt-multi-thread
export OPENAI_API_KEY=sk-...
```

One OpenAI key covers both the chat model and the embeddings. Any provider works for the chat, see [Providers](../providers/README.md).

Everything goes in `src/main.rs`. Freyja is async, so the program runs inside an `async fn main` on Tokio:

```rust
// The `use` lines from each section go here, and the two tools from "Tools for orders".

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    // The index, the agent and the chat loop go here, in that order.
    Ok(())
}
```

Each section below says where its code goes, and [`examples/support.rs`](https://github.com/rizukirr/Freyja/blob/main/examples/support.rs) is the finished file.

## Help articles in an index

An [`Index`](../guides/retrieval.md) holds the articles and finds the ones closest to a question. Here they are four sentences, and in practice they are your help center, split into chunks as in [Index your documents](load-documents.md). This code goes at the top of `main`:

```rust
use freyja::{Client, EndpointPreset, Index};

let client = Client::from_env(EndpointPreset::OpenAi.config().default_model("gpt-5.4-mini"))?;

let help = Index::new(client.clone(), "text-embedding-3-small");
help.add([
    "Refunds go back to the original payment method within 5 business days.",
    "Orders can be returned within 30 days of delivery.",
    "Standard shipping takes 3 to 5 business days. Express shipping takes 1 to 2.",
    "Error E1042 at checkout means the bank declined the card.",
])
.await?;
```

The agent will search them with [hybrid search](../guides/retrieval.md#searching-by-words-too), which matches by meaning and by words together. Meaning finds "how long until I get my money back?" for the refund article, and words find "E1042", which a search by meaning tends to miss.

## Tools for orders

A tool is a Rust function with `#[tool]`. Freyja writes the JSON schema the model sees from the function's arguments, and runs the function when the model asks. These two functions go above `main`:

```rust
use freyja::tool;

#[tool(description = "Looks up an order by the id the customer gave, and returns its status and total")]
fn lookup_order(order_id: String) -> String {
    match order_id.as_str() {
        "A1001" => "A1001: shipped on 2 December, arriving 5 December, total $42.00".to_string(),
        "A1002" => "A1002: delivered on 1 December, total $18.50".to_string(),
        _ => format!("no order with id {order_id}"),
    }
}

#[tool(description = "Refunds an order in full. A person approves every refund before it runs")]
fn refund_order(order_id: String, reason: String) -> String {
    format!("refund issued for {order_id}: {reason}")
}
```

In a real shop these call your order system. A tool can be `async fn`, and see [Tool calling](../reference/tools.md) for tools that hold a database pool.

## The agent

The agent gets a system prompt, the three tools, and a guard. The guard runs before every tool call and answers `Allow`, `Deny` or `Ask`. `Ask` pauses the run before the refund happens. This goes in `main`, after the index:

```rust
use freyja::{Agent, Decision};

let agent = Agent::new(client)
    .system(
        "You are a support agent for an online shop. Search the help articles before \
         answering a question about policy, and answer only from them. Look up an order \
         before talking about it, and ask for the order id if the customer gave none. When \
         a customer asks for a refund, call refund_order without asking them to confirm, \
         since a person approves it. Keep answers short.",
    )
    .tool(help.into_tool("search_help", "Searches the help articles", 3).hybrid())
    .tool(lookup_order)
    .tool(refund_order)
    .guard(|call, _cx| match call.name.as_str() {
        "refund_order" => Decision::Ask,
        _ => Decision::Allow,
    })
    .max_turns(8);
```

`into_tool` turns the index into a search tool, and `.hybrid()` makes it search by words too. `max_turns` caps how many model calls one message can take.

## Talking to it

A conversation keeps the transcript in storage. `JsonlStorage` writes it to a file, so a paused refund is still waiting after the program restarts.

When a run stops with `StopReason::Paused`, `pending` lists the calls waiting for a person, and `resume` carries on with their decision. This loop is the last thing in `main`, just before `Ok(())`:

```rust
use freyja::{JsonlStorage, StopReason};
use std::io::{self, BufRead, Write};

let mut chat = agent.conversation(JsonlStorage::open("support-chat.jsonl")?);
let mut lines = io::stdin().lock().lines();
loop {
    print!("you> ");
    io::stdout().flush()?;
    let Some(line) = lines.next() else { break };
    let line = line?;
    if line.trim().is_empty() {
        continue;
    }

    let mut run = chat.send(line.trim()).await?;
    while run.stop == StopReason::Paused {
        for call in chat.pending().await? {
            println!("approval needed: {} {}", call.name, call.arguments);
        }
        print!("approve? [y/n] ");
        io::stdout().flush()?;
        let approved = matches!(lines.next(), Some(Ok(answer)) if answer.trim() == "y");
        run = chat
            .resume(|_call| {
                if approved {
                    Decision::Allow
                } else {
                    Decision::Deny("a support lead did not approve it".to_string())
                }
            })
            .await?;
    }
    println!("agent> {}", run.answer);
}
```

A denied refund reaches the model as the reason you gave, so it can tell the customer.

## Run it

```bash
cargo run
```

A run on `gpt-5.4-mini`:

```text
you> How long does a refund take?
agent> Refunds go back to the original payment method within 5 business days.
you> Order A1002 arrived broken, please refund it.
approval needed: refund_order {"order_id":"A1002","reason":"Order arrived broken"}
approve? [y/n] y
agent> Refund issued for A1002.
```

The first answer came from the help articles. For the second, the agent looked up the order, asked to refund it, and waited until the approval came in.

## Score its answers

One good chat does not show that the agent works. [`Eval`](../guides/testing.md#scoring-answers) asks it a fixed set of questions, each in a conversation of its own, and counts how many answers pass a check. Put this after the agent is built and before the chat loop:

```rust
use freyja::testing::{Eval, called, contains};

if std::env::args().nth(1).as_deref() == Some("eval") {
    let report = Eval::new()
        .case("How long does a refund take?", contains("5 business days"))
        .case("What does error E1042 mean?", contains("declined"))
        .case("Where is order A1001?", called("lookup_order"))
        // With no order id, it should ask for one instead of guessing.
        .case("Where is my order?", |trial| !called("lookup_order")(trial))
        .case("Order A1002 arrived broken, please refund it.", |trial| {
            trial.run.stop == StopReason::Paused
        })
        .repeat(3)
        .run(&agent)
        .await;
    println!("{report}");
    return Ok(());
}
```

The refund question passes when the run pauses for approval, so the eval never issues a refund.

```bash
cargo run -- eval
```

```text
15 of 15 passed, 8370 tokens
3/3 How long does a refund take?
3/3 What does error E1042 mean?
3/3 Where is order A1001?
3/3 Where is my order?
3/3 Order A1002 arrived broken, please refund it.
```

An earlier version of this agent passed 3 of 5, asking each question once. Both failures were in the wording the model reads:

- Asked "Where is my order?", it told the customer about order A1001. The description of `lookup_order` said "by its id, such as A1001", and the model used the example as the customer's order. The description now has no example id, and the system prompt says to ask for one.
- Asked to refund a broken order, it offered a refund instead of requesting it. The system prompt now says to call `refund_order` without asking the customer to confirm.

When a customer gets a bad answer, add their question as a case, then change the prompt until it passes.

## Why it's written this way

Each part of this agent follows a practice from [Designing agents](../design/system-prompt.md):

- The system prompt names when to use each tool, "search the help articles before answering" and "look up an order before talking about it". See [Writing the system prompt](../design/system-prompt.md).
- Each tool does one job, has a verb-and-noun name, and a description that says what comes back. See [Designing tools](../design/tools.md).
- Policy answers come only from the help articles, found with hybrid search. See [Grounding answers](../design/grounding.md).
- The refund is guarded in code, so it waits for a person whatever the model or the customer says. See [Keeping agents safe](../design/safety.md).
- `max_turns` caps how many model calls one message can take. See [Keeping agents safe](../design/safety.md#limit-how-much-a-run-can-do).
- A fixed set of questions measures every change to the prompt. See [Testing and measuring](../design/testing.md).

## Before it talks to real customers

- **Scope tools to the customer.** As written, anyone can ask about any order id. Pass the signed-in customer in a [`Context`](../reference/tools.md) and check it inside `lookup_order` and `refund_order`.
- **Approve from your own UI.** [Human approval](../guides/human-approval.md#a-web-flow) shows the same pause and resume split across two web requests, one from the customer and one from your support team.
- **Keep the index.** `InMemoryVectors` is rebuilt every start. The `freyja-sqlx` crate keeps it in SQLite or Postgres, see [Retrieval](../guides/retrieval.md#keeping-an-index-across-restarts).
- **Survive outages and cap spend.** Wrap the client in `Retry` or `Fallback` ([Handling outages](../guides/outages.md)), and set `Agent::token_budget` ([Controlling cost](../guides/cost.md)).
- **Test it without a key.** A scripted model replays answers you write, so the approval flow runs in your tests with no network. See [Testing](../guides/testing.md).
