# The Pleat format, version 1

A **pleat** is one Markdown file that holds the working state of one thread of work: what it is for, the rules it runs by, what was decided and by whom, the exact values it depends on, and the single next step. Any AI assistant, in any app, can read it and continue the work. Any person can read it too.

This document is the contract. The `pleat` CLI and MCP server enforce it with `pleat check`; the skill teaches assistants to write it.

## 1. Design rules

1. **Lossless where it matters, lossy where it doesn't.** Rules, corrections and exact values are copied word for word. Discussion and reasoning are summarized.
2. **Provenance is explicit.** A decision records who made it. An assistant's suggestion that the user never accepted is not a decision.
3. **One next step.** A pleat always says what to do next, in exactly one `NEXT:` line.
4. **Incremental.** A pleat is updated by *pressing* small deltas into it, not rewritten from scratch.
5. **Self-contained.** Nothing in a pleat may depend on the conversation it came from ("as discussed above" is a defect).
6. **Vendor-neutral.** Plain Markdown with a small YAML header. No tool-specific syntax.

## 2. File layout

```markdown
---
pleat: 1
id: pl-7f3a9c21
title: Thesis chapter 3 rewrite
presses: 4
sessions: 2
updated: 2026-12-05
---

# Thesis chapter 3 rewrite

## Resume
<fixed instructions for the assistant that picks this up; see §4>

## Goal
- Goal: Rewrite chapter 3 so the method section matches the final experiments.
- Status: Sections 3.1–3.2 done; 3.3 in progress.

## Rules
- "Use British spelling."
- "Never cite preprints without a published version."

## Corrections
- Assistant used "dataset" as one word in captions → user wants "data set".

## Decisions
- [user] Drop the ablation table — reviewers found it confusing.
- [accepted] Merge 3.4 into 3.3 — suggested by the assistant, user agreed.

## Facts
- Batch size: 64
- Repo: github.com/example/thesis
- Deadline: 2027-01-15

## Superseded
- Batch size: 32 → 64 — re-ran with more memory.

## Artifacts
- chapter3.tex — overleaf.com/project/abc — 3.1–3.2 final [re-attach]

## Next
- NEXT: Draft 3.3 from the bullet outline in chapter3.tex.
- OPEN: Should figure 3.2 use log scale?
- UNRESOLVED: Fact "epochs" — 40 in the paper draft vs 50 in train.yaml.

## Log
- #1 2026-12-01 claude — first press: goal, rules, outline.
- #4 2026-12-05 codex — +1 decision, +2 facts, 1 open item closed.
```

### 2.1 Front matter

| Key | Type | Required | Meaning |
|---|---|---|---|
| `pleat` | integer | yes | Format version. This document defines `1`. |
| `id` | string | yes | Stable id, `pl-` + 8 lowercase hex characters. Never changes. |
| `title` | string | yes | Human name of the thread of work. |
| `presses` | integer ≥ 0 | yes | How many times state has been pressed in. |
| `sessions` | integer ≥ 1 | no | How many chats or agent sessions have worked on it. Default 1. |
| `updated` | date `YYYY-MM-DD` | yes | Date of the last press. |

Values are single-line scalars. Quotes are optional. Unknown keys are kept and ignored.

### 2.2 Title line

The first heading after the front matter is `# <title>`. It is informational; `title` in the front matter wins.

### 2.3 Sections

Exactly these ten `##` sections, in this order:

| Section | Holds | Copy rule |
|---|---|---|
| `Resume` | Fixed instructions to the next assistant (§4). | Fixed text |
| `Goal` | `Goal:` the real objective; `Status:` where things stand. | Summarize |
| `Rules` | How the user wants the work done, in their words. | **Verbatim** |
| `Corrections` | `<what the assistant did> → <what the user wanted>` | **Verbatim** |
| `Decisions` | `[user]` or `[accepted]` + decision + ` — ` + why. | Summarize, keep tag |
| `Facts` | `Key: value` lines: numbers, names, versions, paths, URLs, IDs, commands, dates. | **Verbatim** |
| `Superseded` | `<old> → <new> — <reason>` | Summarize |
| `Artifacts` | `<name> — <link or path> — <state>`; `[re-attach]` if the user must upload it again. | Summarize |
| `Next` | One `NEXT:` line; any `OPEN:` questions; any `UNRESOLVED:` conflicts. | Summarize |
| `Log` | One line per press: `#<n> <date> <tool> — <what changed>`. | Summarize |

Every section is a bullet list (`- `). Tables are allowed in `Facts` when there are many values. A section with nothing in it contains exactly `None.`

### 2.4 Provenance tags

| Tag | Where | Meaning |
|---|---|---|
| `[user]` | Decisions | The user made this decision. |
| `[accepted]` | Decisions | The assistant proposed it and the user explicitly agreed. |
| `NEXT:` | Next | The one concrete next action. Exactly one. |
| `OPEN:` | Next | A question the user has not answered. Unanswered assistant suggestions go here, not in Decisions. |
| `UNRESOLVED:` | Next | Two sources disagree and nobody has said which wins. Both versions are written out. |
| `[re-attach]` | Artifacts | The next session needs the user to provide this file again. |

### 2.5 Secrets

A pleat never contains passwords, API keys, tokens, private keys, or card or bank account numbers. They are written as `[secret removed: re-enter it]`. `pleat check` fails a file that contains one, and `pleat redact` replaces them.

### 2.6 Size

The working budget is **2,000 words**. Past the budget, compress in this order: older `Log` lines into one summary line, then `Goal` narrative, then move bulky `Facts` into an artifact and link it. Never drop lines from `Rules`, `Corrections`, `Decisions` or `Facts` to save space.

## 3. Pressing (incremental updates)

A **press** merges a *delta* into a pleat. A delta is written in the same section format, without front matter, and contains only what changed. Sections it doesn't mention are untouched.

Inside a delta section:

| Delta bullet | Effect |
|---|---|
| `- text` | Appended, unless an equivalent bullet already exists (compared ignoring case, spacing and trailing punctuation). Replaces `None.` |
| `- Key: value` in `Goal`, `Facts` or `Next` | If a bullet with the same `Key:` exists, it is replaced. In `Facts`, the old value is recorded in `Superseded` as `Key: old → new`. In `Next`, a new `NEXT:` always replaces the old one. |
| `- REPLACE: <old> => <new>` | The bullet containing `<old>` is replaced by `<new>`. In `Rules`, `Corrections`, `Decisions` and `Facts`, `<old> → <new>` is also added to `Superseded`, unless `<new>` only adds a tag or detail to `<old>`. Changes in `Goal`, `Artifacts`, `Next` and `Log` are progress and are not recorded there. |
| `- DROP: <text>` | The bullet containing `<text>` is removed (for example, an `OPEN:` question that got answered). |

Every press also: increments `presses`, sets `updated`, appends a `Log` line, and keeps the previous version in the store's history so it can be diffed.

## 4. The Resume section

`Resume` always contains this text (assistants may translate it, never weaken it):

> This pleat is the complete, current state of this work; the earlier conversations are not available. Read all of it before replying. Follow **Rules** and **Corrections** in every reply. Use **Facts** exactly as written; never round or "correct" them. Don't propose anything in **Superseded** again unless the user brings it up. Start from **Next**. Keep pressing new state into this same pleat as the work continues.

## 5. Lifecycle

| Verb | What happens |
|---|---|
| **press** | Capture what changed since the last press, as a delta, into the pleat. Done at milestones: a decision settled, a deliverable finished, a topic closed. |
| **pass** | Press one last time, then produce a ready-to-paste handoff for another chat, app or agent. |
| **unfold** | Load a pleat at the start of a new session, confirm the goal and `NEXT:`, and continue. |

Pressing early is the point: details are captured while they are still word-for-word in the conversation, before any app's automatic summarizer has paraphrased them.

## 6. Conformance

`pleat check` reports these rule ids:

| Id | Level | Rule |
|---|---|---|
| `P001` | error | Front matter missing or invalid (§2.1). |
| `P002` | error | A required section is missing, or sections are out of order (§2.3). |
| `P003` | error | `Next` has no `NEXT:` line, or more than one. |
| `P004` | error | A secret-shaped value is present (§2.5). |
| `P005` | warning | Over the word budget (§2.6). |
| `P006` | warning | A `Decisions` bullet has no `[user]` or `[accepted]` tag. |
| `P007` | warning | Text depends on a past conversation ("as discussed above", "see earlier"). |
| `P008` | warning | An empty section doesn't say `None.` |
| `P009` | warning | A `Corrections` or `Superseded` bullet has no `→`. |
| `P010` | info | `UNRESOLVED:` items are present. |
| `P011` | info | An unknown `##` section is present (it is kept). |

A pleat **conforms** when it has no errors.
