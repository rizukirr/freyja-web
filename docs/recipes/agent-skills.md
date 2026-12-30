---
title: Give an AI agent skills from SKILL.md files
sidebar_label: Agent skills
description: "Give a Freyja agent skills from SKILL.md files with Agent::skill: name the folders, review what is in them, guard the tools, and test it without a key."
---

# Agent skills

A skill is a folder with a `SKILL.md` file that explains how to do one kind of task. The [Agent Skills](https://agentskills.io) format gives it a short header, with a name and a description, and then the instructions. The model sees every description from the start and reads the instructions only when a task needs them, so ten long skills cost little until one is used.

Freyja does not look for skills. Your app names each folder with `Agent::skill`, so you decide which ones to trust.

This is about agents you build with Freyja. To teach your own coding agent to write Freyja code, see [Use it with a coding agent](../getting-started.md#use-it-with-a-coding-agent).

## A skill

Save this as `skills/refunds/SKILL.md`:

```markdown
---
name: refunds
description: How to answer a customer who wants a refund. Use when someone asks for money back or returns an item.
---

# Refunds

1. Ask for the order number if the customer gave none.
2. Orders can be refunded within 30 days of delivery.
3. Offer store credit after that, never cash.
4. End every answer with "Anything else I can help with?"
```

The description does the most work. It is all the model has when it decides whether to read the rest, so say what the skill is for and when to use it.

## Give it to an agent

```bash
cargo add freyja
cargo add tokio --features macros,rt-multi-thread
```

```rust
use freyja::{Agent, Client, Model, Preset};

fn build_agent(model: impl Model + 'static) -> std::io::Result<Agent> {
    Agent::new(model)
        .system("You are a support agent for an online shop. Keep answers short.")
        .skill("skills/refunds")
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    // Connects to OpenAI with the key in OPENAI_API_KEY.
    let client = Client::from_preset(Preset::OpenAI);
    let agent = build_agent(client)?;

    let run = agent
        .ask("Order A1002 came 45 days ago. Can I get my money back?")
        .await?;
    println!("{}", run.answer);
    Ok(())
}
```

The path is the folder, not the file. A relative path starts at the directory the program was started in. For several skills, pass a list:

```rust
let agent = Agent::new(client).skills(["skills/refunds", "skills/returns"])?;
```

Both return a `Result`, because they read `SKILL.md` right away. A missing file, a broken header or two skills with the same name is an error that names the path, so a mistake shows up when the program starts and not in the middle of a chat.

When a skill should apply to every answer, put its text in the system prompt instead.

## How the model reads it

All the skills share one tool, `read_skill`. Its schema lists each name and description. The model passes `skill` to get the instructions, and adds `file` to read another file in the folder, such as `references/limits.md`, when the skill mentions one. Your system prompt does not change.

`read_skill` goes through the [guard](../guides/agents.md#the-guard) and [hooks](../guides/hooks.md) like any other tool. A guard that allows tools by name has to allow it:

```rust
.guard(|call, _cx| match call.name.as_str() {
    "read_skill" | "lookup_order" => Decision::Allow,
    _ => Decision::Ask,
})
```

## A skill stays for the whole conversation

Half of an instruction can say the opposite of the whole, so Freyja never cuts a skill the model has read:

- [`tool_output_limit` and `old_tool_output_limit`](../guides/long-running-agents.md#shorten-tool-output) skip everything `read_skill` returns.
- When a [window](../guides/memory.md) or a summary leaves out the message that loaded the skill, Freyja sends its instructions right after the system prompt instead. This also works after a restart, as long as your storage keeps that message.

Another file of the skill can still be dropped by a window or a summary. The instructions stay and still mention it, so the model can read it again.

A loaded skill therefore takes up context on every later request, on top of a window's own budget. Keep `SKILL.md` under about 5,000 tokens, and move details to other files. The price stays low, because providers read a prompt they have seen recently from their cache at about a tenth of the input price. See [Paying less](../guides/cost.md#paying-less).

## Review a skill before you add it

A skill is an instruction to your agent. Freyja cannot tell whether that instruction is safe, and no scanner can prove it, so a person has to read it:

1. Copy the skill into your own repository, so every later change is reviewed too. Do not download one when the program runs, and never load one a user uploaded.
2. Read every file in the folder, as plain text. A rendered page hides HTML comments, and the model reads those.
3. Refuse a skill that sends data somewhere, fetches a URL and follows it, overrides other rules, or hides something from the user.
4. Remove secrets and anything the model has no use for.
5. Keep the folder read-only where the program runs. `SKILL.md` is read once, but the other files are read when the model asks, so they could change after your review.

Freyja limits what a skill can reach:

| | |
|---|---|
| Folders | Only the ones you name. Nothing is searched for or downloaded. |
| Files | Any file in the folder except hidden ones, such as `.env`. Nothing outside it, also not through `..` or a symbolic link. |
| Scripts | Never run. The model can read one as text. |
| Permissions | None. `allowed-tools` in the header is ignored. |
| Hidden text | A file with control characters or invisible Unicode is refused. |
| Size | 256 KiB for each file. |

A skill can still talk the agent into using the tools it has, so keep a [guard](../guides/human-approval.md) on the risky ones. See [Keeping agents safe](../design/safety.md).

## Test it without a key

A [scripted model](../guides/testing.md#a-scripted-model) asks for the skill, and the test checks that the text reaches the second request and not the first. It needs `cargo add serde_json --dev`:

```rust
use freyja::testing::ScriptedModel;
use serde_json::json;
use std::sync::Arc;

#[tokio::test]
async fn the_model_can_read_a_skill() {
    let model = Arc::new(
        ScriptedModel::new()
            .tool_call("read_skill", json!({"skill": "refunds"}))
            .text("Store credit only."),
    );
    let agent = build_agent(model.clone()).unwrap();
    agent.ask("Can I get my money back?").await.unwrap();

    // The first request lists the skill, the second carries its text.
    let requests = model.requests();
    assert!(!format!("{:?}", requests[0]).contains("store credit"));
    assert!(format!("{:?}", requests[1]).contains("store credit"));
}
```

This shows that the skill loads and can be read. Whether a real model picks the right skill depends on your descriptions, and an [eval](../guides/testing.md#scoring-answers) with `called("read_skill")` measures that.

## Things to know

- `name` takes lowercase letters, digits and single hyphens, up to 64 characters. `description` takes up to 1024 characters, plain, quoted or folded over several lines. Freyja does not use the other header fields.
- To package skills together with tools, write a function that takes an `Agent` and returns one. There is no separate plugin type.
