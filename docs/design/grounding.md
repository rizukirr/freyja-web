---
title: Grounding AI agent answers in your own data
sidebar_label: Grounding answers
description: "How to keep an AI agent's answers grounded in your own documents: search before answering, cite sources, and say so when the answer is not there."
---

# Grounding answers

A model answers from what it learned in training, which knows nothing about your shop, your product or your customer. Grounding means the agent answers from your own data instead, and says so when the data does not cover the question. In Freyja that data reaches the model through retrieval, a tool, or a document in the message.

## Pick how the data gets in

| Your data | Send it by | Recipe |
|---|---|---|
| One document that fits in the model's context | Attaching it to the message | [Chat with a PDF](../recipes/ask-a-pdf.md) |
| Many documents, or one too long to send | Searching an index, which is RAG | [Index your documents](../recipes/load-documents.md) |
| Records that change, such as orders or accounts | A tool that reads them when asked | [Customer support agent](../recipes/support-agent.md) |

## Search before answering

An index becomes a tool with `into_tool`. The model decides when to call it, so tell it to search first, and to answer only from what it finds:

```rust
let agent = Agent::new(client)
    .system("Answer from the help docs. Search them before answering.")
    .tool(index.clone().into_tool("search_docs", "Searches the help docs", 3).hybrid());
```

`.hybrid()` searches by words as well as meaning. A search by meaning finds "how do I get my money back?" for an article about refunds, but it can miss an exact error code, product name or id. Searching both ways catches both. See [Searching by words too](../guides/retrieval.md#searching-by-words-too).

## Let it cite the source

Each search result carries its metadata, so a chunk added with a `source` shows the model where it came from:

```text
1. Refunds are paid within five days.
   page: 4
   source: handbook.md
```

Ask for the source in the system prompt, and the answer can point to it. The model sees every metadata key, so keep values it should not read, such as internal ids, out of a searched index.

## Give it a way out

When the documents do not cover a question, the model will still try to answer unless it has something else to say. Give it a fixed phrase:

```rust
.system("Answer only from the help docs. When they do not say, answer: not stated.")
```

A fixed phrase is also easy to check for in a test, see [Testing and measuring](testing.md).

## Keep each user inside their own data

When an index holds many users' documents, a filter keeps a search inside one user's. The model never sees the filter and cannot change it:

```rust
let tool = index
    .clone()
    .into_tool("search_notes", "Searches this user's notes", 3)
    .filter(json!({"user": user_id}));
```

## When the answer feeds your code

When the answer goes into a program rather than to a person, ask for it as a typed value instead of parsing text. See [Structured output](../guides/structured-output.md).
