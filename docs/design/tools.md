---
title: Designing tools for AI agents
sidebar_label: Designing tools
description: "How to design tools an AI agent uses well: clear names and descriptions, few typed arguments, small results, and errors the model can act on."
---

# Designing tools

A tool is all the model knows about an action: a name, a description and an argument schema. The model picks tools and fills in arguments from those alone, so a tool that is clear to a person reading only those three things is one the model uses well. Anthropic's [Writing effective tools for agents](https://www.anthropic.com/engineering/writing-tools-for-agents) covers this in depth.

In Freyja a tool is a Rust function with `#[tool]`. See [Tool calling](../reference/tools.md) for the mechanics.

## One job, a clear name

Give each tool one job, and name it with a verb and a noun: `lookup_order`, `refund_order`, `search_help`. A tool that does several things depending on a mode argument makes the model choose twice, and it chooses wrong more often.

Each tool's definition is sent with every request, so an agent with forty tools pays for forty definitions on every turn and has more ways to pick the wrong one. Give an agent the tools its job needs. When jobs differ, split them across agents, see [Multi-agent](../guides/multi-agent.md).

## A description that says when

The description is where the model learns when to call the tool and what comes back. Write it for someone who has never seen your code:

```rust
#[tool(description = "Looks up an order by the id the customer gave, and returns its status and total")]
fn lookup_order(order_id: String) -> String {
    // ...
}
```

"The id the customer gave" tells the model where the argument comes from. Be careful with an example value such as "A1001" here, because the model can use it as a real one. The [customer support agent](../recipes/support-agent.md#score-its-answers) did exactly that when a customer gave no id. "Returns its status and total" tells the model it does not need a second tool for the total.

## Few arguments, typed

Every argument is one more thing the model can get wrong. Ask only for what the tool cannot find on its own.

A fixed set of choices is an enum, which the schema lists, so the model can only pick one of them:

```rust
use schemars::JsonSchema;
use serde::Deserialize;

#[derive(Deserialize, JsonSchema)]
#[serde(rename_all = "snake_case")]
enum Speed {
    Standard,
    Express,
}

#[tool(description = "Quotes the shipping price for an order. Use it when the customer asks what shipping costs")]
fn quote_shipping(order_id: String, speed: Speed) -> Result<String, String> {
    // ...
}
```

Deriving the schema needs `serde` and `schemars` in your own `Cargo.toml`: `cargo add serde --features derive` and `cargo add schemars`.

`strict = true` asks the provider to hold the model to the schema exactly. A schema is still guidance rather than a guarantee, so a tool checks what it receives, as any code does with input from outside.

## Never ask the model who the user is

An argument such as `customer_id` lets the model, or a user talking to it, pick any customer. Put the signed-in user in a `Context` instead. A `#[tool]` that takes `cx: &Context` first reads it, and the parameter is left out of the schema, so the model cannot supply it:

```rust
use freyja::{Context, ToolError};

struct CustomerId(String);

#[tool(description = "Lists the signed-in customer's orders")]
fn my_orders(cx: &Context) -> Result<String, ToolError> {
    let customer = cx.require::<CustomerId>()?;
    Ok(format!("orders for {}: A1001, A1002", customer.0))
}

let mut cx = Context::new();
cx.insert(CustomerId("c_42".to_string()));
let run = chat.send("what are my orders").context(&cx).await?;
```

See [Where state goes](../reference/tools.md#where-state-goes).

## Small results

A tool's result becomes part of the conversation and is sent again on every later turn, so a large result is paid for many times. Return what the model needs to answer, not the whole record. A `String` reaches the model as plain text, and any other value as JSON.

## Errors the model can act on

A failed tool is not a failure of your program. Return `Err` with a message, and the model reads it as `error: <message>` and can recover. Write the message for the model: say what went wrong and what to do next.

```rust
_ => Err(format!("no order with id {order_id}. Ask the customer to check the id on their receipt")),
```

From that, the model asks the customer to check the id instead of apologising in a loop. See [Fallible tools](../reference/tools.md#fallible-tools).

## Side effects need a person or a check

A tool that changes something, such as a refund, an email or a deletion, is where an agent can do real harm. Put a guard in front of it, see [Keeping agents safe](safety.md).
