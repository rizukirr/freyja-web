---
title: retro-checks
date: 2026-11-28
status: approved
---

# retro-checks: Design

## Problem

The docs lead with `Agent`, and the low-level calls `client.generate`, `client.generate_as` and `client.stream` belong only on the low-level guide, the Client reference and the wire-format pages. In the agent-first-docs run, that rule was checked by hand with grep in two tasks and two review rounds. Nothing stops a later edit from bringing a low-level call back onto a guide page.

## Goals

1. `test/low-level-calls.test.mjs` exports nothing and defines `findLowLevelCalls(root)`, which walks every `.md` and `.mdx` file under `root`, skips `calling-the-model-directly.md`, `reference/client.md`, anything under `reference/wire/`, `specs/` and `plans/`, and returns each match of `client\.generate|client\.stream` as `path:line`. Criterion: a test writes a fixture tree to a temporary directory with one guide page containing `client.generate(&request)` and one allowed page containing the same, and `findLowLevelCalls` returns exactly the guide page's match.
2. The same file fails the build when the real `docs/` has a match. Criterion: a test asserts `findLowLevelCalls(docs)` is empty, `npm test` passes at HEAD, and it fails when `client.generate(&request)` is added to `docs/getting-started.md`.
3. A failure names each offending `path:line` and links the rule. Criterion: the assertion message lists the matches and names `docs/calling-the-model-directly.md` as where low-level calls belong.

## Non-goals

- Checking that code snippets compile.
- Checking the freyja repo's examples.

## Constraints

- No new dependency. Node's `node:test`, `node:fs/promises`, `node:path` and `node:os` only.
- Runs under the existing `npm test` script, `node --test test/*.test.mjs`, which the deploy workflow already runs.
- Run limits: at most 3 verify rounds, at most $0 on paid runs.

## Approach

Pushback: no simpler framing, a grep in a test is the smallest thing that runs on every build. One test file, matching the style of `test/diagrams.test.mjs`. The allowed list lives in the test as a small array so a reader sees the rule where it is enforced.

## Alternatives considered

- A grep step in `.github/workflows/deploy.yml`. Would not run under `npm test` locally.

## Testing

The file is its own test: a fixture case proves it can fail, and the real-docs case guards HEAD.

## Open questions

N/A: none.
