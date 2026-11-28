---
title: "A dialect is not a provider"
description: "Why Freyja keeps a wire format separate from the endpoint that speaks it."
slug: dialects-and-endpoints
tags: [architecture, rust]
---

An endpoint is where a request goes. A dialect is the format it uses. Freyja keeps those decisions separate because many endpoints speak the same wire format.

This is how a library with four dialects can reach a much larger set of providers, gateways, and local runtimes.

<!-- truncate -->

## The request belongs to your application

`GenerateRequest` describes messages, tools, sampling controls, and response formats without inheriting one vendor's JSON layout. `GenerateResponse` returns the same neutral types.

The selected dialect translates at the boundary. OpenAI Responses, Chat Completions, Gemini, and Anthropic arrange those concepts differently, but the application does not need to build their native payloads.

## The endpoint owns deployment details

`EndpointConfig` combines a dialect with a base URL, credentials, default model, and a name used in errors. Paths, query parameters, and additional headers let that configuration reach gateways with their own conventions.

```rust
use freyja::{Dialect, EndpointConfig};

let endpoint = EndpointConfig::new(
    Dialect::OpenAiChat,
    "local",
    "http://localhost:11434/v1",
);
```

A preset is a convenient maintained configuration. It is not a separate execution path or a requirement for reaching an endpoint.

## Portability has an honest boundary

Freyja refuses a capability before sending only when the wire format has nowhere to represent it. If the field can be represented, the remote endpoint decides whether its particular model accepts the value.

An unset option remains unset. Freyja does not fill in a sampling default that changes meaning when you switch vendors.

The [architecture guide](https://github.com/rizukirr/freyja/blob/main/docs/internals/architecture.md) and [capability model](https://github.com/rizukirr/freyja/blob/main/docs/internals/capability-model.md) explain the implementation boundaries and refusal rules.
