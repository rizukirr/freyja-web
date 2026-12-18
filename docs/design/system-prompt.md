---
title: Writing the system prompt for an AI agent
sidebar_label: Writing the system prompt
description: "How to write a system prompt for an AI agent: its role, its rules, when to use each tool, and what to say when it does not know."
---

# Writing the system prompt

The system prompt is the agent's standing instructions. It goes at the top of every request the agent makes, before the conversation, and it is the first thing to change when an agent behaves badly. In Freyja it is `Agent::system`.

This page covers what belongs in it for an agent that uses tools. For prompting in general, the providers' own guides are thorough and kept current: [Anthropic](https://docs.claude.com/en/docs/build-with-claude/prompt-engineering/overview), [OpenAI](https://platform.openai.com/docs/guides/prompt-engineering) and [Google](https://ai.google.dev/gemini-api/docs/prompting-strategies).

## Say who it serves and what for

One or two sentences of role tell the model what kind of answer fits. A support agent and a coding agent asked the same question should answer differently.

```rust
let agent = Agent::new(client).system(
    "You are a support agent for an online shop. You help customers with orders, \
     shipping and refunds.",
);
```

## Say when to use each tool

The model decides on its own whether to call a tool. Left alone it often answers from what it already knows, which for a policy question means a confident guess. Name the situations that need a tool:

```rust
.system(
    "You are a support agent for an online shop. Search the help articles before \
     answering a question about policy, and answer only from them. Look up an order \
     before talking about it, and ask for the order id if the customer gave none. When \
     a customer asks for a refund, call refund_order without asking them to confirm, \
     since a person approves it. Keep answers short.",
)
```

That is the prompt of the [customer support agent](../recipes/support-agent.md). Each rule points at one tool: "search the help articles" at `search_help`, "look up an order" at `lookup_order`, "asks for a refund" at `refund_order`.

What a tool does and what its arguments mean belongs in the tool's own description, which the model reads next to the tool. The system prompt says when, the description says what. See [Designing tools](tools.md).

## Give it something to say when it does not know

A model asked something its sources do not cover will still try to answer. Give it an answer to fall back on:

```rust
.system("Answer only from the attached document. When it does not say, answer: not stated.")
```

A fixed phrase is also easy to check for in a test. See [Grounding answers](grounding.md).

## Write rules as plain instructions

Short sentences, one rule each, are easier for the model to follow and for you to change. Say what to do rather than listing what not to do, and give the reason when a rule is surprising, so the model can apply it to cases you did not foresee.

When a rule has to hold every time, such as "never refund without approval", do not leave it to the prompt. A prompt is followed most of the time. A [guard](safety.md) runs in your code and is followed every time.

## Keep it stable, and keep it short

The system prompt is sent with every model call of every run, so its length is paid for on every turn. Providers cache a repeated prefix, which makes a long, stable prompt cheaper, see [Controlling cost](../guides/cost.md#paying-less).

Facts that change per request, such as the customer's name or plan, do not belong in the system prompt. Put them in the user's message, or let a tool look them up, so one agent can serve every request. An `Agent` is cheap to share, see [Sharing an agent](../guides/agents.md#sharing-an-agent).

## Change it with a test in hand

A prompt change that fixes one question can break another. Keep a list of questions with the answers you expect, and run it before and after each change. See [Testing and measuring](testing.md).
