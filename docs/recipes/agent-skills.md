---
title: Give an AI agent skills from SKILL.md files
sidebar_label: Agent skills
description: "Let a Freyja agent read SKILL.md files when a task needs them: read the files you choose, list them in one tool, and return the full text on request."
---

# Agent skills

A skill is a folder with a `SKILL.md` file that explains how to do one kind of task. The [Agent Skills](https://agentskills.io) format gives it a short header, with a name and a description, and then the instructions. The model sees every description from the start and reads the instructions only when a task needs them, so ten long skills cost little until one is used.

Freyja does not look for skills or load them. Your app decides which files to trust, and one tool hands them to the model. This page builds that tool in about 70 lines.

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

## Read the file

```bash
cargo add freyja serde_json
cargo add tokio --features macros,rt-multi-thread
```

```rust
use std::path::Path;

struct Skill {
    name: String,
    description: String,
    text: String,
}

impl Skill {
    /// Reads `SKILL.md` from a folder the app chose.
    fn read(folder: impl AsRef<Path>) -> Result<Self, Box<dyn std::error::Error>> {
        let path = folder.as_ref().join("SKILL.md");
        let text = std::fs::read_to_string(&path)
            .map_err(|error| format!("{}: {error}", path.display()))?;
        let field = |name: &str| {
            text.lines()
                .skip(1)
                .take_while(|line| line.trim_end() != "---")
                .find_map(|line| line.strip_prefix(name)?.strip_prefix(':'))
                .map(|value| value.trim().to_string())
                .filter(|value| !value.is_empty() && !value.starts_with(['>', '|', '"', '\'']))
                .ok_or_else(|| {
                    format!(
                        "{}: `{name}` must be plain text on one line",
                        path.display()
                    )
                })
        };
        Ok(Self {
            name: field("name")?,
            description: field("description")?,
            text: text.clone(),
        })
    }
}
```

The header is YAML, and this reads only the simple case: plain text on one line. A quoted or folded description is an error that names the file. A plain one that wraps onto a second line is cut at the end of the first, so keep it on one line. If you use skills written by others, read the header with a YAML crate instead.

## One tool for all the skills

The list of skills is only known when the program runs, so this is a [`Tool` written by hand](../extending/tool.md) rather than a `#[tool]` function. Its description lists the skills, and a call returns the text of one.

```rust
use freyja::{Context, Tool, ToolDefinition, ToolError, ToolFuture};
use serde_json::{Value, json};

/// Lists the skills to the model, and returns the one it asks for.
struct ReadSkill(Vec<Skill>);

impl Tool for ReadSkill {
    fn name(&self) -> &str {
        "read_skill"
    }

    fn definition(&self) -> ToolDefinition {
        let mut description =
            "Returns the instructions for a kind of task. Read the one that fits before you start:"
                .to_string();
        for skill in &self.0 {
            description.push_str(&format!("\n- {}: {}", skill.name, skill.description));
        }
        let names: Vec<&str> = self.0.iter().map(|skill| skill.name.as_str()).collect();
        ToolDefinition::new("read_skill", description).parameters(json!({
            "type": "object",
            "properties": {"name": {"type": "string", "enum": names}},
            "required": ["name"]
        }))
    }

    fn call<'a>(&'a self, arguments: &'a str, _cx: &'a Context) -> ToolFuture<'a> {
        Box::pin(async move {
            let arguments: Value = serde_json::from_str(arguments).map_err(ToolError::Arguments)?;
            let name = arguments["name"].as_str().unwrap_or_default();
            self.0
                .iter()
                .find(|skill| skill.name == name)
                .map(|skill| skill.text.clone())
                .ok_or_else(|| ToolError::Execution(format!("there is no skill named {name:?}")))
        })
    }
}
```

The model picks a name from the list and never sends a path, so it cannot read any other file.

## Give them to an agent

```rust
use freyja::{Agent, Client, EndpointPreset, Model};

fn build_agent(model: impl Model + 'static, skills: Vec<Skill>) -> Agent {
    Agent::new(model)
        .system("You are a support agent for an online shop. Keep answers short.")
        .tool(ReadSkill(skills))
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    // Connects to OpenAI with the key in OPENAI_API_KEY.
    let client = Client::from_env(EndpointPreset::OpenAi)?;
    let agent = build_agent(client, vec![Skill::read("skills/refunds")?]);

    let run = agent
        .ask("Order A1002 came 45 days ago. Can I get my money back?")
        .await?;
    println!("{}", run.answer);
    Ok(())
}
```

The model reads the skill first and then answers by its rules: no refund after 30 days, store credit instead, and the closing question.

To add a skill, add another `Skill::read` to the list. When a skill should apply to every answer, skip the tool and put its text in the system prompt.

## Test it without a key

A [scripted model](../guides/testing.md#a-scripted-model) asks for the skill, and the test checks that the text reaches the next request and not the first one:

```rust
use freyja::testing::ScriptedModel;
use std::sync::Arc;

#[tokio::test]
async fn the_model_can_read_a_skill() {
    let model = Arc::new(
        ScriptedModel::new()
            .tool_call("read_skill", json!({"name": "refunds"}))
            .text("Store credit only."),
    );
    let agent = build_agent(model.clone(), vec![Skill::read("skills/refunds").unwrap()]);
    agent.ask("Can I get my money back?").await.unwrap();

    // The first request lists the skill, the second carries its text.
    let requests = model.requests();
    assert!(!format!("{:?}", requests[0]).contains("store credit"));
    assert!(format!("{:?}", requests[1]).contains("store credit"));
}
```

This shows that the tool works. Whether a real model picks the right skill depends on your descriptions, and an [eval](../guides/testing.md#scoring-answers) with `called("read_skill")` measures that.

## Things to know

- A skill is an instruction to your agent. Load only files you wrote or have read, and never one a user uploaded.
- A skill cannot give an agent new powers. It can still talk the agent into using the tools it has, so keep a [guard](../guides/human-approval.md) on the risky ones.
- This tool returns `SKILL.md` only. If a skill points to other files in its folder, return those through the same kind of fixed list. Running a skill's scripts is a much bigger step, and needs a sandbox.
- The text arrives as a tool result, so [`tool_output_limit`](../guides/long-running-agents.md#shorten-tool-output) can cut a long skill, and a window or a summary can drop it later in a long chat. The model can read it again.
