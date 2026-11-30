# core-concepts: Implementation Plan

**Spec:** docs/specs/2026-11-30-core-concepts-design.md
**Goal:** Ten guide pages under a Core concepts category, and the old pages trimmed to link to them.
**Architecture:** Tasks 1 to 3 each write their own guide files in parallel worktrees. Task 4 wires the sidebar and index and trims the old pages. Source of truth for the API: `REPO = /home/rizukirr/Projects/freyja` (src/ and tests/). Read it, never edit it.

## Global constraints
- Plain writing: no em or en dash, no semicolon in prose, one line per paragraph, sentence-case headings, no bold label lists.
- Every Rust example uses the real API. Before writing a name, find it in REPO/src. Prefer examples adapted from REPO/tests, which are known to work. Mark examples that need a key or network as such in prose, not as `no_run` attributes (these are Markdown pages).
- Each guide opens with one paragraph on what the feature is for, then sections, then "## See also" linking the related guides and reference pages with relative links.
- Pages outside `calling-the-model-directly.md`, `reference/client.md`, `reference/wire/` and `guides/structured-output.md` must not call `client.generate` or `client.stream`.
- No commit carries a Co-Authored-By line or any other trailer.
- Checks: `npm test` and `npm run build` exit 0.

### Task 1: Agents, conversations and memory guides → verify: the three files exist, and `npm test` and `npm run build` exit 0

**Blocked by:** none

**Files:**
- Create: `docs/guides/agents.md`
- Create: `docs/guides/conversations.md`
- Create: `docs/guides/memory.md`
- Modify: `docs/reference/storage.md`

- [ ] `agents.md` "Agents": what an agent is, `Agent::new(model)` with any `Model`, every builder method (`tool`, `tools`, `system`, `model`, `max_tokens`, `temperature`, `top_p`, `reasoning_effort`, `tool_choice`, `extra_for`, `max_turns`, `token_budget`, `memory`, `guard`, `hook`, `into_tool`), `ask`, `conversation`, `Run` and its fields, every `StopReason` with what causes it, cloning and sharing an agent across requests.
- [ ] `conversations.md` "Conversations": `Conversation`, `send`, `send_with` and `Context`, `send_streaming` and `send_streaming_with`, what is stored and when, a failed run storing nothing, `storage()`, `clear`, `summary`, `compact` and `Compact::keep`, `pending` and `resume` (short, linking human approval), repair of broken tool call pairs.
- [ ] `memory.md` "Memory": `Memory` and why it is separate from storage, `Window::last`, `Window::tokens` with `TokenCounter` and `HeuristicCounter` and a custom counter (closure and struct, including a tiktoken-style example marked as using an external crate), `Window::summarize` and `Summarizer`, `window_by_groups` and `window_by_tokens`, writing a `Memory` with `State`, `MemoryError` and `MemoryFuture`. Move the memory material from `reference/storage.md` here and leave `storage.md` covering only storage, with a link to this guide where the memory sections were.
- [ ] Run checks. Commit as "Guides for agents, conversations and memory".

### Task 2: Hooks, observability, human approval and multi-agent guides → verify: the four files exist, and `npm test` and `npm run build` exit 0

**Blocked by:** none

**Files:**
- Create: `docs/guides/hooks.md`
- Create: `docs/guides/observability.md`
- Create: `docs/guides/human-approval.md`
- Create: `docs/guides/multi-agent.md`

- [ ] `hooks.md` "Hooks": the `Hook` trait, each method with its arguments (`before_model`, `after_model`, `before_tool`, `after_tool` with `ToolCall`), `Flow::Continue` and `Flow::Stop` and `StopReason::Stopped`, order of several hooks, hooks being synchronous, a timing hook, a stop-after-n-calls hook, hooks versus the guard.
- [ ] `observability.md` "Observability": the `tracing` feature, `Tracing` and `with_content`, the event fields of each event, the `run` span and its fields, wiring a `tracing-subscriber` (marked as an external crate), `Run::usage`, `token_budget` and `StopReason::OverBudget`, tool tokens through `call_metered` and `MeteredFuture`, computing cost from usage.
- [ ] `human-approval.md` "Human approval": `Decision::Ask`, `StopReason::Paused`, `pending` and `ToolCall`, `resume` and its variants, the guard still applying, answering `Ask` again, results saved before the next model call, restarts with `JsonlStorage`, a web-request flow (pause in one request, approve in another), limits (`ask` cannot resume, sub-agents error).
- [ ] `multi-agent.md` "Multi-agent": `into_tool` and `AgentTool` (task argument, fresh run, tokens, guard scope), `Team` (transfer tools, same-send answer, `run.agent`, restarts, guards on transfers, `AgentEvent::Handoff`, `StopReason::HandedOff`), and a section on choosing between them.
- [ ] Run checks. Commit as "Guides for hooks, observability, human approval and multi-agent".

### Task 3: Structured output, media and testing guides → verify: the three files exist, and `npm test` and `npm run build` exit 0

**Blocked by:** none

**Files:**
- Create: `docs/guides/structured-output.md`
- Create: `docs/guides/media.md`
- Create: `docs/guides/testing.md`
- Modify: `test/low-level-calls.test.mjs`
- Modify: `docs/extending.md`

- [ ] `structured-output.md` "Structured output": `ResponseFormat` (`JsonObject`, `JsonSchema`), `strict_schema`, `Client::generate_as` and `Error::OutputMismatch`, schemas from `schemars`, provider support with links to provider pages, typed tool arguments versus typed output. Add `'guides/structured-output.md'` to `ALLOWED_FILES` in `test/low-level-calls.test.mjs`.
- [ ] `media.md` "Media": images in a user turn with `InputContent::ImageUrl` and `Message::new`, data URLs, sending through `Agent::ask`, which turns may hold images and the local refusal, token cost, provider differences linking provider pages.
- [ ] `testing.md` "Testing": `ScriptedModel` (`text`, `tool_call`, `respond`, `requests`), `GenerateResponse::new` and `Usage::new` for custom responses, testing tools, guards and hooks with `ToolCall::new`, `Recorder` and `ScriptedModel::replay` with the file format, `storage_conformance` for a backend, testing a `Team`. Move the testing material from `extending.md` here and leave a short pointer.
- [ ] Run checks. Commit as "Guides for structured output, media and testing".

### Task 4: Wire it in → verify: `npm test` and `npm run build` exit 0, `sidebars.js` lists the ten guides, `docs/building-an-agent.md` is under 150 lines, and every public item name from the crate is found in the docs

**Blocked by:** Task 1, Task 2, Task 3

**Files:**
- Modify: `sidebars.js`
- Modify: `docs/README.md`
- Modify: `docs/features.md`
- Modify: `docs/building-an-agent.md`
- Modify: `docs/getting-started.md`
- Modify: any page whose links break

- [ ] `sidebars.js`: after the "Start here" category, add `{type: 'category', label: 'Core concepts', collapsed: false, items: ['guides/agents', 'guides/conversations', 'guides/memory', 'guides/hooks', 'guides/human-approval', 'guides/multi-agent', 'guides/structured-output', 'guides/media', 'guides/observability', 'guides/testing']}`. Keep "Build with Freyja" with `building-an-agent`, `calling-the-model-directly` and `extending`.
- [ ] `docs/README.md`: add a "Core concepts" table with one row per guide.
- [ ] `docs/features.md`: add rows to "What works" for hooks, `Tracing` and run spans, token budgets, record and replay, pause and resume, `into_tool` and `Team`, each linking its guide.
- [ ] `docs/building-an-agent.md`: rewrite as a short tutorial (declare a tool, build an agent, ask, hold a conversation, things that bite) under 150 lines, moving each long feature section out and linking the guide that now holds it. Keep the tool loop diagram.
- [ ] `docs/getting-started.md`: point "Next" at the guides.
- [ ] Run checks and the public-item loop. Commit as "Add a Core concepts section and link the guides".
