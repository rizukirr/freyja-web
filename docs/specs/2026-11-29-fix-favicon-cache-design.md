---
title: fix favicon-cache
date: 2026-11-29
status: approved
---

# fix favicon-cache: Design

## Problem

Failure:  User screenshot shows the old lowercase f green favicon in the browser tab on "Provider-" while http://127.0.0.1:3000/freyja-web/img/favicon.svg returned HTTP 200 (Content-Type: image/svg+xml, 292 bytes, new Fehu-wing SVG) and https://rizukirr.github.io/freyja-web/img/favicon.svg returned the old 205-byte lowercase f SVG (PR #2 state: OPEN, mergedAt: null)
Repro:    Confirmed 1 of 1 via curl against http://127.0.0.1:3000/freyja-web/ (HTML emits <link data-rh="true" rel="icon" href="/freyja-web/img/favicon.svg">), curl against https://rizukirr.github.io/freyja-web/img/favicon.svg (serves old lowercase f because PR #2 is unmerged), and headless Brave screenshot of http://127.0.0.1:3000/freyja-web/img/favicon.svg (renders the new Fehu-wing icon cleanly)
Isolated: git diff 60f8fbe..9555190 -- docusaurus.config.js shows favicon remained 'img/favicon.svg' (unchanged URL) while static/img/favicon.svg content changed from 205 bytes to 292 bytes; PR #2 is still OPEN

## Goals

1. The guard test named in the report fails at BASE and passes at HEAD.
2. The failing command from Failure exits 0 at HEAD.
3. The full test suite passes at HEAD.

## Non-goals

No behaviour change other than the one the cause names.

## Constraints

No interface change.

## Approach

Cause:    docusaurus.config.js:42 on repl-run/brand-identity keeps the unchanged unversioned favicon URL 'img/favicon.svg' (identical to main at 60f8fbe:docusaurus.config.js:41), so browsers that previously visited /freyja-web/ continue displaying the old lowercase f bitmap from their persistent favicon cache keyed by /freyja-web/img/favicon.svg (and the live GitHub Pages site still serves main while PR #2 is unmerged)
Refuted:  SURVIVED (read-only refuter confirmed no overriding favicon.ico, manifest, or duplicate rel="icon" exists, SVG and <link data-rh="true"> markup are valid, and also proved a query string like img/favicon.svg?v=2 would trigger a 302 redirect to a missing directory under docusaurus serve with trailingSlash: true at node_modules/@docusaurus/core/lib/commands/serve.js:60-70, so the fix must use a distinct .svg filename rather than a query string)

## Alternatives considered

N/A: a diagnosis, not a design. The refuter's result is under Approach.

## Testing

Guard:    Add a test in test/brand-identity.test.mjs asserting config.favicon is a distinct branded .svg path without query strings (not the legacy 'img/favicon.svg'), plus a check in scripts/check-browser.mjs fetching the rendered <link rel="icon"> URL directly and asserting HTTP 200, image/svg+xml, and the Fehu-wing path; fails today on 9555190 because config.favicon is 'img/favicon.svg'

## Open questions

N/A: the report was approved as written.
