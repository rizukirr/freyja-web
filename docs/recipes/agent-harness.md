---
title: Build an agent harness in Rust
sidebar_label: Agent harness
description: "Build a small agent harness with Freyja: approval before each command, a run that continues after a crash, limits, and a context that stays small."
---

# Agent harness

A harness is the program around a model that lets it do real work. It runs the tools, asks before something risky, keeps the context small, stops a run that costs too much, and picks the work up again after a crash. Coding agents such as Claude Code and OpenCode are harnesses.

Freyja has the parts that are the same in every harness. This page puts most of them together in one small program that can run commands on your computer. Messages during a run and stopping halfway are left out to keep it short, and the [bigger example](#a-bigger-example) has both.

## What Freyja does and what you write

| Part | Who | Where to read more |
|---|---|---|
| Call the model and run its tools until it answers | Freyja | [Agents](../guides/agents.md) |
| Pause before a risky call | Freyja pauses, you ask the person | [Human approval](../guides/human-approval.md) |
| Continue after a crash or an error | Freyja | [Long-running agents](../guides/long-running-agents.md#continue-after-a-failure) |
| Shorten tool output and summarize old steps | Freyja, with limits you set | [Long-running agents](../guides/long-running-agents.md#shorten-tool-output) |
| Try a failed model call again | Freyja | [Handling outages](../guides/outages.md) |
| Stop at a number of turns or tokens | Freyja, with limits you set | [Controlling cost](../guides/cost.md) |
| Report each step as it happens | Freyja reports, you show it | [Streaming answers](../guides/streaming.md#showing-what-the-agent-is-doing) |
| Take messages while it works | Freyja | [Long-running agents](../guides/long-running-agents.md#send-messages-while-it-runs) |
| Stop a run halfway | Freyja | [Stopping a request](../guides/agents.md#stopping-a-request) |
| Read files, edit them and run commands | You | [Tool calling](../reference/tools.md) |
| A sandbox | You | [Before you let it loose](#before-you-let-it-loose) |
| The screen and the keyboard | You | This page |

## Set up

```bash
cargo new my-harness
cd my-harness
cargo add freyja
cargo add tokio --features macros,rt-multi-thread,process,time
export ANTHROPIC_API_KEY=your-key
```

The blocks below go into `src/main.rs` in order. The command tool uses `sh`, so run it on Linux, macOS or WSL.

## A tool that runs commands

```rust
use freyja::tool;
use std::{process::Stdio, time::Duration};

#[tool(description = "Runs a shell command in the project folder and returns its output")]
async fn run_command(command: String) -> Result<String, String> {
    let child = tokio::process::Command::new("sh")
        .args(["-c", &command])
        .stdin(Stdio::null())
        .kill_on_drop(true)
        .output();
    let output = tokio::time::timeout(Duration::from_secs(120), child)
        .await
        .map_err(|_| "stopped after two minutes".to_string())?
        .map_err(|error| error.to_string())?;
    Ok(format!(
        "{}\n{}{}",
        output.status,
        String::from_utf8_lossy(&output.stdout),
        String::from_utf8_lossy(&output.stderr)
    ))
}
```

One tool is enough to start, because a shell can list, read and change files. The tool sets its own time limit, because Freyja does not put one on tools.

## The agent

```rust
use freyja::{Agent, Decision, Model, Retry, Summarizer};

fn build_agent(model: impl Model + Clone + 'static) -> Agent {
    let summarizer = Summarizer::new(model.clone());

    Agent::new(Retry::new(model, |wait| tokio::time::sleep(wait)))
        .system("You work in the user's project folder. Look before you change anything.")
        .tool(run_command)
        .guard(|_call, _cx| Decision::Ask)
        .max_turns(100)
        .token_budget(1_000_000)
        .tool_output_limit(40_000)
        .old_tool_output_limit(5, 2_000)
        .summarize_at(100_000, summarizer)
}
```

The guard answers `Ask` for every call, so no command runs until a person allows it. The other settings keep a long run under control:

- `max_turns` and `token_budget` end a run that goes on too long.
- `tool_output_limit` cuts one very long output, and `old_tool_output_limit` cuts older ones further.
- `summarize_at` replaces older steps with a summary before the context fills up. Pick a number below your model's limit.
- `Retry` repeats a model call that failed for a passing reason, such as a rate limit.

## Run, pause, continue

```rust
use freyja::{
    AgentEvent, Conversation, Error, JsonlStorage, Run, StopReason, StreamEvent, ToolCall,
};
use std::io::Write;

/// Sends `message`, or continues unfinished work without one. Asks `decide`
/// about every call that waits for approval.
async fn work(
    chat: &mut Conversation<JsonlStorage>,
    message: Option<&str>,
    decide: impl Fn(&ToolCall) -> Decision + Sync,
) -> Result<Run, Error> {
    let mut run = match message {
        Some(text) => chat.send(text).stream(show).await?,
        None => chat.resume(&decide).stream(show).await?,
    };
    while run.stop == StopReason::Paused {
        run = chat.resume(&decide).stream(show).await?;
    }
    Ok(run)
}

/// Prints what the agent is doing.
fn show(event: AgentEvent) {
    match event {
        AgentEvent::Model(StreamEvent::TextDelta(text)) => print!("{text}"),
        AgentEvent::ToolStart { name, .. } => println!("[{name} started]"),
        AgentEvent::ToolResult { name, .. } => println!("[{name} finished]"),
        _ => {}
    }
    let _ = std::io::stdout().flush();
}
```

A run that needs approval ends with `StopReason::Paused`. `resume` asks `decide` about each waiting call and carries on, and the loop repeats until the agent stops for another reason.

## The chat

```rust
use freyja::{Client, EndpointPreset};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let client = Client::from_env(EndpointPreset::Anthropic)?;
    let mut chat = build_agent(client).conversation(JsonlStorage::open("session.jsonl")?);

    if chat.unfinished().await? {
        println!("Continuing the work that was cut off.");
        report(work(&mut chat, None, ask_user).await);
    }
    while let Some(line) = read_line("\nyou> ") {
        if !line.is_empty() {
            report(work(&mut chat, Some(&line), ask_user).await);
        }
    }
    Ok(())
}

/// Shows a waiting call to the user. Anything but `y` refuses it, and the
/// model reads why.
fn ask_user(call: &ToolCall) -> Decision {
    println!("\n{} {}", call.name, call.arguments);
    match read_line("y to allow, or say why not> ") {
        Some(answer) if answer == "y" => Decision::Allow,
        answer => Decision::Deny(format!("the user says: {}", answer.unwrap_or_default())),
    }
}

/// The next typed line, or `None` when the input ends.
fn read_line(prompt: &str) -> Option<String> {
    print!("{prompt}");
    let _ = std::io::stdout().flush();
    let line = std::io::stdin().lines().next()?.ok()?;
    Some(line.trim().to_string())
}

fn report(result: Result<Run, Error>) {
    match result {
        Ok(run) => println!("\n[{:?}, {} tokens]", run.stop, run.usage.total_tokens),
        Err(error) => println!("\n{error}"),
    }
}
```

`JsonlStorage` writes each finished step to `session.jsonl`, and `unfinished` finds work that was cut off.

## Try it

```bash
cargo run
```

Ask it to run `echo hi`. When it shows the command, press Ctrl+C instead of answering, then start it again. It shows the same command and waits for your answer:

```text
Continuing the work that was cut off.

run_command {"command": "echo hi"}
y to allow, or say why not> y
[run_command started]
[run_command finished]
hi
[Answered, 390 tokens]
```

If the program dies while a command is running, nobody knows whether the command finished. It is shown again in the same way, so check before you allow it a second time.

## Test it without a key

Approval and restarts are the parts that must not break. A [scripted model](../guides/testing.md#a-scripted-model) tests both:

```bash
cargo add --dev serde_json
```

```rust
#[cfg(test)]
mod tests {
    use super::*;
    use freyja::testing::ScriptedModel;
    use serde_json::json;
    use std::sync::{
        Arc,
        atomic::{AtomicUsize, Ordering::Relaxed},
    };

    #[tokio::test]
    async fn a_command_waits_for_approval_and_survives_a_restart() {
        let file = std::env::temp_dir().join(format!("harness-{}.jsonl", std::process::id()));
        let _ = std::fs::remove_file(&file);
        let model = Arc::new(
            ScriptedModel::new()
                .tool_call("run_command", json!({"command": "echo it-ran"}))
                .text("Done."),
        );

        // The first process stops while the command waits.
        let agent = build_agent(model.clone());
        let mut chat = agent.conversation(JsonlStorage::open(&file).unwrap());
        let run = chat.send("Try it").await.unwrap();
        assert_eq!(run.stop, StopReason::Paused);
        assert!(!format!("{:?}", model.requests()).contains("it-ran"));
        drop(chat);

        // The next one finds the work and finishes it after one question.
        let agent = build_agent(model.clone());
        let mut chat = agent.conversation(JsonlStorage::open(&file).unwrap());
        assert!(chat.unfinished().await.unwrap());
        let asked = AtomicUsize::new(0);
        let allow = |_: &ToolCall| {
            asked.fetch_add(1, Relaxed);
            Decision::Allow
        };
        let run = work(&mut chat, None, allow).await.unwrap();

        assert_eq!((run.answer.as_str(), asked.load(Relaxed)), ("Done.", 1));
        assert!(format!("{:?}", model.requests()[1]).contains("exit status: 0"));
        std::fs::remove_file(&file).unwrap();
    }
}
```

## Before you let it loose

An approved command can do anything your user account can do. Reading each one is the only protection in this program, so read them.

- Do not answer `Allow` by looking at the start of a command. `ls; rm -rf .` also starts with `ls`. To skip the question for safe work, add separate tools that can only read, and allow those by name.
- A file or a web page can contain instructions, and the model may follow them. See [Do not trust text the agent reads](../design/safety.md#do-not-trust-text-the-agent-reads).
- To run without a person watching, put the whole program in a container or a virtual machine that holds nothing you would miss, and limit its network access.

## A bigger example

[mini-agent](https://github.com/rizukirr/mini-agent) is a coding agent built on the same parts. It adds tools that read and edit files inside one folder, shows each edit before you approve it, takes messages while it works, and stops on Ctrl+C. [Build a coding agent in Rust with Freyja](https://rizukirr.vercel.app/blog/build-a-coding-agent-in-rust-with-freyja/) builds it step by step.

To add skills, see [Agent skills](agent-skills.md). To add tools from an MCP server, see [MCP servers](../guides/mcp.md).
