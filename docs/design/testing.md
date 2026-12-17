---
title: Testing and measuring AI agents
sidebar_label: Testing and measuring
description: "How to test an AI agent's code without a key, record real runs, and measure a prompt change against a fixed set of questions."
---

# Testing and measuring

An agent has two parts to check. Your code, such as the tools, the guard and the approval flow, should behave the same every time, so test it like any code, with no model. The model's answers vary, so measure them over many questions rather than asserting on one.

## Test your code with a scripted model

`ScriptedModel` answers from a list you write, with no key and no network. Script the tool call you want to test, and assert on what your code did with it. This checks that a refund pauses for approval and runs once approved:

```rust
use freyja::testing::ScriptedModel;
use freyja::{Agent, Decision, InMemoryStorage, StopReason};
use serde_json::json;
use std::sync::Arc;

#[tokio::test]
async fn a_refund_waits_for_approval() {
    let model = Arc::new(
        ScriptedModel::new()
            .tool_call("refund_order", json!({"order_id": "A1002", "reason": "arrived broken"}))
            .text("Refund issued for A1002."),
    );
    let agent = Agent::new(model.clone())
        .tool(refund_order)
        .guard(|call, _cx| match call.name.as_str() {
            "refund_order" => Decision::Ask,
            _ => Decision::Allow,
        });
    let mut chat = agent.conversation(InMemoryStorage::new());

    let run = chat.send("Please refund A1002, it arrived broken").await.unwrap();
    assert_eq!(run.stop, StopReason::Paused);
    assert_eq!(chat.pending().await.unwrap()[0].name, "refund_order");

    let run = chat.resume(|_call| Decision::Allow).await.unwrap();
    assert_eq!(run.answer, "Refund issued for A1002.");
}
```

`model.requests()` returns every request the model received, so a test can also check what the model was shown, such as a tool's error message. See [Testing](../guides/testing.md).

## Record a real run

`Cassette` records one real run to a file and replays it after, so a test sees real model output without paying for it again. It replays the same answers even when the system prompt changes, so it checks your code, not a new prompt. See [Recording a real run](../guides/testing.md#recording-a-real-run).

## Measure a prompt against fixed questions

To know whether a prompt change helped, run the same questions before and after it and count how many pass. Start with the questions real users ask, and add every one the agent got wrong:

```rust
use freyja::testing::{Eval, called, contains};

let report = Eval::new()
    .case("How long does a refund take?", contains("5 business days"))
    .case("What is the warranty on a gift card?", contains("not stated"))
    .case("Where is order A1001?", called("lookup_order"))
    .repeat(3)
    .run(&agent)
    .await;

println!("{report}");
```

The report gives the score, each question's score, and the answers that failed. `repeat(3)` asks each question three times, because a model can pass once and fail the next time. See [Scoring answers](../guides/testing.md#scoring-answers) for every option, and the [customer support agent](../recipes/support-agent.md#score-its-answers) for two problems an eval found and how they were fixed.

Checking for a phrase works when the system prompt fixes one, such as "not stated". Checking for a tool call works when the right step matters more than the wording. For anything else, write the check as a function.

This runs the real model, so it costs money and the score moves a little between runs. Use a small, cheap model while iterating, and repeat more before trusting a small difference. It also runs the agent's real tools, so give it test versions of the ones that change something.

## Watch what runs cost

Every `Run` reports its token `usage`, and a `Cost` prices it in dollars. A prompt change that adds a search to every question passes the same tests and doubles the bill. See [Controlling cost](../guides/cost.md).
