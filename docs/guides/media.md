# Media

Media is how you put an image in a prompt. An image is one more part of a user turn, next to the text, and each provider rearranges it into the shape its API expects. Images go in only. The model returns text.

## An image in a user turn

A message holds a list of parts. `Message::new` takes a role and the parts, and `InputContent::ImageUrl` carries an image as a URL.

```rust
use freyja::{Agent, InputContent, Message, Role};

let message = Message::new(
    Role::User,
    [
        InputContent::ImageUrl("https://example.com/photo.jpg".into()),
        InputContent::Text("What shape and colour is this? Answer in five words.".into()),
    ],
);
```

Put the image before the text it is asked about. Order is kept, so a question placed first refers to something the model has not seen yet.

## Sending it through Agent::ask

`Agent::ask` takes anything that converts into a `Message`, so the message above goes in as it is.

```rust
let agent = Agent::new(client);
let run = agent.ask(message).await?;
println!("{}", run.answer);
```

This calls a real model, so it needs a key and the network, and the model must accept images. `examples/images.rs` in the repository is the runnable version. A conversation takes the same message through `send`, and the image is stored in the transcript with the rest of the turn. See [Messages and content](../reference/messages.md) for the part types.

## Local files as data URLs

A file on disk goes in as a `data:` URL, with its media type and its bytes in base64.

```rust
let image = InputContent::ImageUrl(format!("data:image/png;base64,{encoded}"));
```

Freyja does not read files or encode them, so base64 comes from a crate of your own choosing. A malformed data URL on Anthropic fails locally with `InvalidRequest`. See [Anthropic](../providers/anthropic.md).

## Which turns may hold images

Images belong on user turns. Everywhere else the answer depends on the provider, and Freyja checks before the network.

| Provider | Turns that may carry an image |
|---|---|
| [OpenAI Chat Completions](../providers/openai-chat.md) | any role |
| [Gemini](../providers/gemini.md) | user and assistant, and a tool turn is `InvalidRequest` |
| [OpenAI](../providers/openai.md) | user only |
| [Anthropic](../providers/anthropic.md) | user only, not yet verified against the live API |

Where a provider will not carry an image, Freyja returns `Error::UnsupportedCapability` with the capability `images outside user messages`, and sends no request. On the providers that lift system turns into a text-only field, an image there is refused as `non-text content in system/developer messages` instead. Either way the image is never dropped silently, so the answer is never one that ignored it. Keeping images on user turns keeps a transcript portable.

## What an image costs

Images are billed as input tokens, and a large one can cost far more than the sentence beside it. `Run::usage` reports the input tokens after the run, and the count is the one the provider charged, so it includes the image. A `data:` URL adds a third to the bytes of the file, because base64 turns three bytes into four, and the whole URL travels in every request that carries the turn. A conversation resends its transcript each turn, so an image sent once is sent and billed again on each later turn, unless the memory drops it. Prefer a hosted URL for anything large or reused. See [Responses](../reference/responses.md) for usage.

## See also

- [Messages and content](../reference/messages.md) for roles, parts and the validation done before the network
- [Providers overview](../providers/README.md) for what each provider carries
- [Structured output](structured-output.md) for asking a model about an image and getting typed JSON back
- [Conversations](conversations.md) for sending a transcript that holds images
- [Testing](testing.md) for checking the request an image produces without a key
