---
title: core-concepts
date: 2026-11-30
status: approved
---

# core-concepts: Design

## Problem

The agent layer added in 0.5 and 0.6 is documented as short sections inside one page, "Building an agent", and half of "Storage". Hooks, observability, testing, conversations, human approval and multi-agent work have no page of their own. The Features page omits hooks, `Tracing`, run spans, the token budget, record and replay, pause and resume, `into_tool` and `Team`. `AgentTool`, `Compact`, `MemoryError` and `ModelFuture` are never named.

## Goals

1. A "Core concepts" sidebar category, placed after "Start here", with one guide page each under `docs/guides/`: `agents`, `conversations`, `memory`, `hooks`, `human-approval`, `multi-agent`, `structured-output`, `media`, `observability`, `testing`. Criterion: the ten files exist, `sidebars.js` lists them in that order, and `npm run build` passes.
2. Each guide explains its topic fully, with at least one complete worked example whose API names match the freyja source, and links to the matching reference pages. Criterion: every guide has at least one Rust code block, and a reviewer checking each guide's names against `~/Projects/freyja/src` finds none that does not exist.
3. Every public item of the crate is named somewhere on the site. Criterion: a loop over the item names in the crate's generated `all.html` finds each in `docs/**/*.md` outside specs and plans.
4. "Building an agent" becomes a short tutorial that links into the guides, `reference/storage.md` keeps storage and sends memory to the memory guide, `extending.md` sends testing to the testing guide, and the docs index and getting-started "Next" list the guides. Criterion: `building-an-agent.md` is under 150 lines, and each guide is linked from the docs index.
5. The Features page "What works" covers hooks, `Tracing`, run spans, token budgets, record and replay, pause and resume, `into_tool` and `Team`. Criterion: each name appears in `docs/features.md`.
6. `npm test` passes. The structured-output guide may show `client.generate_as`, since `Agent` has no typed output, so the low-level calls test allows that page. Criterion: `npm test` and `npm run build` exit 0.

## Non-goals

- Changes to the freyja crate.
- Pages for features Freyja does not have (embeddings, vector stores, loaders).
- Rewriting the provider, wire or internals pages.

## Constraints

- Plain writing: no em or en dash, no semicolon in prose, one line per paragraph, sentence-case headings, no bold label lists.
- Every code example must use the real API, checked against the freyja source and tests.
- No new npm dependency.
- Run limits: at most 3 verify rounds, at most $0 on paid runs.

## Approach

Pushback: no simpler framing, the gap is structural. Guides go in `docs/guides/` because `docs/concepts.md` already holds the route `/docs/concepts`. Reference pages stay as they are and guides link to them, so no page appears twice in the sidebar. Three writers work in parallel on separate pages, then one task wires the sidebar, index, Features page and trims the old pages.

## Alternatives considered

- Putting reference pages into Core concepts as well. A doc in two sidebar places confuses navigation.

## Testing

`npm test`, `npm run build` (fails on broken links and anchors), the public-item loop, and a source check of every API name in the new guides.

## Open questions

N/A
