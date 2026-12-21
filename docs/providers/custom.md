---
description: Reach any hosted inference API that copies an existing wire format, such as OpenAI's or Anthropic's, without waiting for a preset.
---

# Custom endpoints

Most hosted inference APIs do not invent a wire format. They copy one, usually OpenAI's or Anthropic's, so that existing client libraries work unchanged. Freyja separates the format from the endpoint so you can take advantage of that without waiting for a preset.

## The two types

| Type | Answers | Example |
|---|---|---|
| `Dialect` | which wire format | `Anthropic` |
| `Client` | which endpoint speaks it | `https://api.z.ai/api/anthropic/v1`, `x-api-key`, `glm-4.6` |

A preset is only a `Client` with the fields filled in. There is nothing a preset can do that you cannot.

## The quickest version

When all you need is a dialect, a URL, and a key:

```rust
use freyja::{Agent, Client, Dialect};

let client = Client::new(Dialect::OpenAIChat, "https://gateway.internal/v1")
    .api_key(std::env::var("GATEWAY_API_KEY")?)
    .label("my-gateway");
let agent = Agent::new(client);
```

`Client::new` takes no key, so `api_key` supplies one from wherever you load it. `label` names the endpoint in errors, and without it errors show the URL's host and port. Auth follows the dialect, so this is `Authorization: Bearer` without saying so. Everything below is for when you need more than those things.

## Pointing at a compatible endpoint

```rust
use freyja::{Client, Dialect};

let client = Client::new(Dialect::Anthropic, "https://gateway.internal/anthropic/v1")
    .api_key(std::env::var("GATEWAY_API_KEY")?)
    .label("my-gateway")
    .default_model("claude-opus-5");
```

`base_url` is the **root**. The dialect appends its own path, `/messages` here, so do not include it yourself. Check with `client.config().url()` if you are unsure. That method is built to be printed, so it withholds credential-shaped query values and never carries the `Auth::Query` key, which makes it differ from the URL a request reaches by exactly those.

A `base_url` may carry a query string. The path is placed before it, not inside it, so `https://gw.test/v1?tenant=acme` produces `https://gw.test/v1/messages?tenant=acme`. Prefer `query` below for anything you are adding deliberately.

## Known compatible endpoints

Starting points, not guarantees. These were correct when written and are **not** verified by any test in this crate, which is exactly why they are documentation rather than presets. Check the vendor's current docs before relying on one.

| Endpoint | Dialect | Base URL | Key variable |
|---|---|---|---|
| DeepSeek | `OpenAIChat` | `https://api.deepseek.com/v1` | `DEEPSEEK_API_KEY` |
| Groq | `OpenAIChat` | `https://api.groq.com/openai/v1` | `GROQ_API_KEY` |
| Together | `OpenAIChat` | `https://api.together.xyz/v1` | `TOGETHER_API_KEY` |
| OpenRouter | `OpenAIChat` | `https://openrouter.ai/api/v1` | `OPENROUTER_API_KEY` |
| Amazon Bedrock | `OpenAIChat` | `https://bedrock-mantle.{region}.api.aws/v1` | `AWS_BEARER_TOKEN_BEDROCK` |
| Google Vertex AI | `OpenAIChat` | `https://aiplatform.googleapis.com/v1/projects/{project}/locations/{location}/endpoints/openapi` | none, see below |
| Cohere | `OpenAIChat` | `https://api.cohere.ai/compatibility/v1` | `COHERE_API_KEY` |

Fireworks, xAI, Mistral, and Gemini's own OpenAI-compatible endpoint speak `OpenAIChat` too. Bedrock takes a Bedrock API key, and reaches Claude, Llama, Mistral and the other models it hosts through this one format. Vertex AI takes a Google Cloud access token, such as the output of `gcloud auth print-access-token`, and names its models with a `google/` prefix, such as `google/gemini-3.5-flash`. That token expires after about an hour, so build a new `Client` with a fresh one before then. Cohere takes its usual API key. Several vendors offer drop-in Claude endpoints that speak `Anthropic`.

Model names are omitted on purpose. They change most often of all, and a wrong one is the single most likely reason a first request fails. Runtimes on your own machine are listed below.

## Local runtimes need no key

A model on your own machine costs nothing per call, which makes it the cheapest way to develop against a real model. Every common local runtime serves the OpenAI Chat Completions format, so it is reached through `OpenAIChat`:

```rust
let client = Client::new(Dialect::OpenAIChat, "http://localhost:8080/v1");
let agent = Agent::new(client).model("qwen3");
```

With no `api_key` call, no key is sent. If you started the server with one, such as `llama-server --api-key`, pass that key with `.api_key(key)`. Errors show the host and port, `localhost:8080`, until you name the endpoint with `.label`.

Freyja needs a model name on every request, so set it with `Agent::model`. A runtime serving one model ignores the name, and any value works. A runtime serving several picks the model by it.

[`examples/local.rs`](https://github.com/rizukirr/Freyja/blob/main/examples/local.rs) runs an agent with a tool this way on Ollama. Run `ollama pull qwen3`, then `cargo run --example local`. Set `LOCAL_BASE_URL` and `LOCAL_MODEL` to point it at another runtime from the table above.

| Runtime | Usual base URL | Needed for tool calls |
|---|---|---|
| llama.cpp (`llama serve`, `llama-server`) | `http://localhost:8080/v1` | `--jinja` |
| Ollama | `http://localhost:11434/v1` | nothing |
| vLLM | `http://localhost:8000/v1` | `--enable-auto-tool-choice` and a `--tool-call-parser` for the model |
| SGLang | `http://localhost:30000/v1` | `--tool-call-parser` |
| LM Studio | `http://localhost:1234/v1` | nothing |
| LocalAI, llamafile, `mlx_lm.server` | `http://localhost:8080/v1` | depends on the model |

Tool calls also need a model trained for them, such as Qwen 3, Llama 3.1 or later, or Mistral. A plain chat works with any model. Embeddings work wherever the runtime serves `/v1/embeddings` with an embedding model loaded, such as llama.cpp started with `--embeddings`, so an `Index` can run locally too.

llama.cpp was checked with Qwen3 1.7B at Q4_K_M: a plain answer, a tool call and a streamed run with a tool call all worked through `OpenAIChat`. The other rows are starting points, as the table above is.

## The settings

Each setting is a chainable method on `Client`:

| Method | Required | Notes |
|---|---|---|
| `Client::new(dialect, url)` | yes | Which format the endpoint speaks, not which vendor built it, and the root URL with no trailing path |
| `api_key` | no | The key, loaded from any source. Without it no key is sent |
| `label` | no | Used for error attribution, so a gateway failure reports the gateway. Defaults to the URL's host and port |
| `auth` | defaulted | Taken from the dialect, override when the endpoint differs |
| `default_model` | no | Used when a request does not name a model |
| `path` | no | Replaces the path the dialect would append, see below |
| `query` | no | Query parameter sent on every request, see below |
| `header` | no | Attribution or routing hints some gateways want |
| `secret_header` | no | A header whose value is a credential |
| `secret_query` | no | A query parameter whose value is a credential |
| `body` | no | Body fields this endpoint wants on every request, see below |
| `prompt_cache` | defaulted | `Anthropic` only: whether to ask the endpoint to cache the prompt |
| `token_limit_field` | defaulted | `OpenAIChat` only: which field carries the output cap |
| `http_client` | no | Your own `reqwest::Client`, for timeouts, proxies or a shared connection pool |

## Paths and query parameters

Two escape hatches for endpoints that do not follow their dialect's URL conventions.

`path` replaces the path the dialect would append. Reach for it when the endpoint's URL looks like neither the dialect nor the vendor, which is common for deployment-scoped gateways:

```rust
let client = Client::new(Dialect::OpenAIChat, "https://acme.openai.azure.com")
    .api_key(key)
    .label("Azure")
    .path("/openai/deployments/gpt4/chat/completions")
    .query("api-version", "2024-02-01");
```

Setting `path` means you own the whole path. Freyja does not check that it agrees with the dialect you chose, because the URLs that need this option agree with nothing.

`query` adds a parameter to every request. Use it for what a deployment pins on every call: an API version, a tenant, a region. Values are percent-encoded on the way out, and the joining is Freyja's problem rather than yours, so a URL never ends up with two `?` no matter how many parameters reach it, including the `alt=sse` that Gemini streaming adds.

An API key does not belong here. See `Auth::Query` below.

## Extra headers, and which one wins

`header` adds a header to every request. Three layers can name the same header: what the dialect requires, what you add here, and what `auth` sets. Only one goes on the wire.

Later wins, so a second `header` call with the same name supersedes the first, and your header supersedes a dialect-required one such as `anthropic-version` when a gateway pins a different version. `auth` outranks both: set an `Authorization` header by hand alongside an API key and the key wins, because that is the channel credentials are meant to travel in.

## Credentials beside the key

A gateway may want a second credential: its own passport header, a signature parameter. `secret_header` and `secret_query` are `header` and `query` with one difference, and it is not on the wire:

```rust
let client = Client::new(Dialect::OpenAIChat, base_url)
    .api_key(std::env::var("OPENAI_API_KEY")?)
    .label("acme-gw")
    .header("x-acme-tenant", "engineering")
    .secret_header("x-acme-passport", &passport)
    .query("api-version", "2024-02-01")
    .secret_query("sig", &signature);
```

A classified value is withheld from everywhere Freyja prints it: `Client`'s `Debug`, transport error messages, and `client.config().url()`. An unclassified one is withheld only if its name looks like a credential, which is a heuristic matching `auth`, `key`, `token`, `secret`, `cookie` and `password` as substrings. That guess cannot know `x-acme-passport` is sensitive, which is the whole reason these two builders exist.

Configuration stays readable either way: `x-acme-tenant` and `api-version` above still print, which is what you want when a gateway is rejecting you.

Classification is by name, and headers and query parameters are kept apart. Marking `sig` secret as a parameter says nothing about a header called `sig`, because they are different values and only one of them was called a credential. The same goes for `Auth::Query`: it names a parameter, not a header.

They also differ on case, because HTTP does. A header name is case-insensitive, so `secret_header("X-Acme-Passport", ..)` answers for every spelling of it and the set holds the lowercased form. A query parameter name is case-sensitive, so `secret_query("Sig", ..)` says nothing about `sig`. The header still goes on the wire spelled the way you wrote it.

The `secret_headers` and `secret_query` fields of `client.config()` hold only the names you classified, which is narrower than what gets withheld, and `secret_headers` holds them lowercased. Ask `client.config().is_secret_header(name)` or `client.config().is_secret_query(name)` for the whole answer: each covers your classification and the name heuristic, and the query one also covers the parameter `Auth::Query` uses. Reading a set alone would tell you that `x-api-key` is not classified, which is true and not the same as saying it is printed.

## Extra body fields

Some endpoints want a field on every request that the neutral model has no name for, a safety configuration, a routing hint, a tier. `body` is the companion to `header`, one layer down:

```rust
let client = Client::new(Dialect::Gemini, base_url)
    .api_key(key)
    .body(json!({"safety_settings": [{"category": "HARM_CATEGORY_HARASSMENT"}]}));
```

It is deep-merged into the wire body, so it adds to what the dialect built rather than replacing it. A request's own [`extra_for`](../reference/requests.md#extra_for) overrides it, which is the right way round: the endpoint sets a standing default, the call overrides it.

Use `body` for a property of the deployment and `extra_for` for anything that varies per call.

## Auth

`Auth` defaults to whatever the dialect conventionally uses, `Bearer` for OpenAI and a named header for Gemini and Anthropic. Override it when a compatible endpoint authenticates differently from the vendor it imitates:

```rust
let client = Client::new(Dialect::Anthropic, "https://gw.test/v1")
    .api_key(key)
    .auth(Auth::Bearer);
```

Some endpoints want the key in the URL rather than in a header. Google's older generative endpoints took `?key=<key>`, and gateways copy the shape:

```rust
let client = Client::new(Dialect::Gemini, base_url)
    .api_key(std::env::var("GEMINI_API_KEY")?)
    .auth(Auth::Query("key"));
```

The key still comes from wherever you told Freyja to look, and only the presentation changes. It is added when the request is sent rather than when the URL is built, so `client.config().url()` stays free of credentials and safe to print. That means the URL `url()` reports and the URL a request reaches differ by this one parameter. A `query` entry of the same name is replaced by the credential.

For a local runtime with no credentials at all, leave out `api_key`. A client made with `Client::new` and no key sends none, and `Auth::None` makes that explicit when you also pass a key you want withheld. Only a preset client fails without a key, with `Error::MissingApiKey`, and `Auth::None` exempts it too:

```rust
let client = Client::new(Dialect::Anthropic, "http://localhost:8080/v1")
    .auth(Auth::None);
```

## The default model is not optional in practice

There is no library-wide default model, because a model name only means something on the endpoint serving it. `gpt-5.6-sol` is meaningless on a third party endpoint, and shipping it as a fallback would produce a confusing 404 rather than a clear error.

So either set `default_model` on the client or `model` on every request. If neither is set, the request fails locally before any network call:

```
invalid request for my-gateway: no model set on the request and no default_model on the endpoint
```

## What compatibility does not guarantee

"Compatible" is a spectrum. An endpoint may implement the format but not tools, ignore `strict`, omit `usage`, or reject a field the real vendor accepts.

Freyja's `UnsupportedCapability` errors are raised by the *dialect*, so they tell you what the format cannot express, not what a particular endpoint declined to implement. Anything in the second category arrives as one of the status-bearing variants with the endpoint's own message. That is deliberate: Freyja will not pretend to know the capabilities of an endpoint it has never seen.

`Client::check` will tell you whether the *dialect* can express a request, before it is sent. It will not tell you whether this endpoint implements everything the dialect can express, because Freyja has never seen it. The honest test of a compatible endpoint is still a real request.

## Starting from a preset

When an endpoint is nearly one Freyja ships, start there and change what differs:

```rust
let client = Client::from_preset(Preset::Anthropic)
    .default_model("claude-sonnet-5")
    .header("x-trace-id", trace_id);
```

## Do not send a preset PR

Popularity is not the bar. `src/endpoint/presets.rs` deliberately holds only the three first-party vendors whose dialects Freyja implements and tests against, and its header comment says so. A preset is a standing promise that a base URL and a default model are still current, and third-party endpoints change both faster than this crate could verify. A stale preset fails at the vendor with a confusing 404; a missing one fails locally with a clear message, or does not fail at all because you supplied the current URL.

That rule is enforced, not just stated. `presets_cover_only_first_party_vendors` asserts the list stays at three, so a PR adding a fourth fails CI by design.

What is welcome instead: a correction to the [compatible-endpoint table](#known-compatible-endpoints) above, which costs a documentation edit rather than a promise, and a bug report for anything a dialect maps wrongly. An endpoint absent from `presets.rs` is no less supported for it, as the whole of this page is about.

## Errors name your endpoint, not the vendor

`Error` carries the `label` you gave your `Client` in every variant, reachable with `error.endpoint()`. So a Claude-compatible gateway configured as `my-gateway` reports `my-gateway`, never `anthropic`, and you can tell which endpoint broke without reading the URL back.

The enum is `#[non_exhaustive]`, so match with a `_` arm. See [Errors](../reference/errors.md).
