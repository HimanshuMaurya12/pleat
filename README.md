<div align="center">

# Pleat

**Fold a long AI session into one small file without losing what matters, then pick it up in any chat app or coding agent.**

[![CI](https://github.com/HimanshuMaurya12/pleat/actions/workflows/ci.yml/badge.svg)](https://github.com/HimanshuMaurya12/pleat/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Agent Skills](https://img.shields.io/badge/Agent%20Skills-compatible-8A2BE2)](https://agentskills.io)
[![MCP](https://img.shields.io/badge/MCP-server-0A7AFF)](#mcp-server)

Claude · ChatGPT · Gemini · Claude Code · Codex · Gemini CLI · any assistant you can paste into

</div>

---

A pleat in fabric folds the cloth without cutting any of it. **Pleat** does the same to a long working session. It keeps the goal, the rules you set, the corrections you made, every decision and who made it, the exact numbers and paths, and the one thing to do next, all in a single Markdown file. Any assistant, from any vendor, can unfold that file and carry on.

```text
 long chat in Claude ──press──▶ ┌──────────────┐ ──unfold──▶ fresh chat in ChatGPT
 coding session in Codex ─────▶ │ .pleat/*.md  │ ──unfold──▶ Claude Code next week
                                └──────────────┘
           rules · corrections · decisions [user] · exact facts · ONE next step
```

## Why

Long sessions break in a predictable way. The app summarizes earlier messages to make room, and summaries paraphrase. **Rules get softened, corrections get dropped, and exact values get rounded.** You notice three hours later, when the assistant uses US spelling again or "corrects" your batch size.

Pleat fixes that with three habits:

- **Press early.** Save state in small deltas *while details are still word-for-word in the conversation*, before any summarizer touches them.
- **Keep provenance.** A decision says whether **you** made it (`[user]`) or **accepted** a suggestion (`[accepted]`). A suggestion you never answered stays an open question, not a decision.
- **Start fresh from the pleat.** A new session that begins with a ~1,000-word pleat is a fraction of the size of the conversation it replaces, in any app.

## What a pleat looks like

```markdown
## Rules
- "Use British spelling."

## Corrections
- Rounded the F1 score to 0.87 → user wants the exact 0.8734 in tables.

## Decisions
- [user] Drop the ablation table — reviewers found it confusing.
- [accepted] Merge 3.4 into 3.3 — fewer forward references.

## Facts
- Batch size: 64
- Submission deadline: 2027-01-15

## Next
- NEXT: Finish the 3.3 results paragraph from results.csv.
- UNRESOLVED: Epochs — 50 in train.yaml vs 40 in the advisor's notes.
```

Full examples: [examples/thesis-chapter-3.md](examples/thesis-chapter-3.md) (writing) and [examples/rate-limiter.md](examples/rate-limiter.md) (code). The format is specified in [docs/SPEC.md](docs/SPEC.md).

## Install

Pick the places you work. Each takes a minute or less; step-by-step guides are in [docs/PLATFORMS.md](docs/PLATFORMS.md).

| Where | How | You get |
|---|---|---|
| **Claude Code** | `/plugin marketplace add HimanshuMaurya12/pleat` then `/plugin install pleat@pleat` | Skill, `/pleat:press` `/pleat:pass` `/pleat:unfold` `/pleat:status`, MCP tools, and hooks that point new sessions at saved pleats and make compaction keep rules and exact values |
| **Gemini CLI** | `gemini extensions install https://github.com/HimanshuMaurya12/pleat` | Skill, MCP tools, context file |
| **Codex** | `npx -y github:HimanshuMaurya12/pleat install agents` then `codex mcp add pleat -- npx -y github:HimanshuMaurya12/pleat mcp` | Skill (`$pleat`), MCP tools |
| **Claude** (web, desktop, mobile) | Upload `pleat-skill.zip` from [Releases](https://github.com/HimanshuMaurya12/pleat/releases) in **Customize → Skills** | Skill |
| **ChatGPT** | Business/Enterprise/Edu: upload the same zip under **Skills**. Any plan: paste [prompts/portable.md](prompts/portable.md) into a Project's or custom GPT's instructions | Skill or instructions |
| **Gemini app** | Create a Skill (formerly a Gem) with [prompts/portable.md](prompts/portable.md) as its instructions | Instructions |
| **Anything else** | Paste [prompts/portable.md](prompts/portable.md) as your first message, or run `pleat prompt` | Instructions |

Once `pleat-cli` is published to npm, `npx -y pleat-cli …` works in place of `npx -y github:HimanshuMaurya12/pleat …`.

## Use

Say it in plain words; every integration understands the same verbs.

| Say | What happens |
|---|---|
| **"press"** or `/pleat` | Saves what changed since the last press: only the delta, merged into the pleat. |
| **"pleat pass"** | Presses, then gives you a ready-to-paste first message for another chat app, or the one command to type in a coding agent. |
| **"pleat unfold \<pleat\>"** or paste a pleat | Loads it, confirms the goal and NEXT in four lines, and continues. |
| **"pleat status"** | Title, press count, NEXT, open and unresolved items. |

After the first press, the assistant presses on its own at milestones (a decision settled, a deliverable finished) and never mid-task.

**Moving between vendors** is the same move: `pleat pass` in Claude, paste into ChatGPT; press there; `pleat pass --to codex` to continue in your editor.

## Features

- **One format, every assistant.** Plain Markdown with a tiny header, written to the [Agent Skills](https://agentskills.io) standard, so the same skill folder works in Claude, Claude Code, Codex, Gemini CLI and ChatGPT workspaces.
- **Incremental presses.** Deltas, not rewrites: `- Key: value` updates a fact, `- REPLACE: old => new` changes a line, `- DROP: text` closes an item. Changed facts move to **Superseded** automatically, so a rejected idea isn't proposed again.
- **Provenance and conflicts.** `[user]` and `[accepted]` decisions; `OPEN:` for unanswered questions; `UNRESOLVED:` writes out both versions when two sources disagree.
- **A linter for state.** `pleat check` enforces the format: one NEXT, tagged decisions, a word budget, no references to "the chat above", and no secrets. 11 rules with ids, JSON output and `--strict` for CI.
- **Secret guard.** Presses that contain API keys, tokens, private keys, passwords or card numbers (Luhn-checked) are refused; `pleat redact` cleans files.
- **History and diffs.** Every press keeps the previous version; `pleat diff` shows what changed, section by section.
- **Claude Code hooks.** At session start, Claude is told which pleats the project has (without loading them). Before compaction, the summary is instructed to keep rules, corrections and exact values word for word.
- **Honest about savings.** The assistant never claims token numbers it can't see. Pressing doesn't shrink the current chat; the saving comes from continuing in a fresh one.

## CLI

```bash
npx -y github:HimanshuMaurya12/pleat help     # or: npm i -g pleat-cli, once published
```

```text
pleat new "API rate limiter" --goal "Per-key limits without a new service"
pleat press api-rate-limiter --delta delta.md --tool codex   # or pipe the delta on stdin
pleat check .pleat/*.md --strict                             # lint, exit 1 on problems
pleat diff api-rate-limiter                                  # what the last press changed
pleat pass api-rate-limiter --to chatgpt --lean              # first message for a new chat
pleat stats api-rate-limiter                                 # words, rough tokens, per section
pleat redact notes.md                                        # strip secrets in place
pleat install agents                                         # copy the skill to ~/.agents/skills
```

Pleats live in `--dir`, else `$PLEAT_DIR`, else `./.pleat` (when it exists or you're at a git repo root), else `~/.pleat`.

## MCP server

`pleat mcp` serves seven tools over stdio: `pleat_list`, `pleat_read`, `pleat_new`, `pleat_press`, `pleat_check`, `pleat_diff` and `pleat_pass`. The Claude Code plugin and Gemini CLI extension start it for you, pointed at the project's `.pleat/`. Anywhere else:

```bash
claude mcp add pleat -- npx -y github:HimanshuMaurya12/pleat mcp
codex mcp add pleat -- npx -y github:HimanshuMaurya12/pleat mcp
```

`pleat_press` validates every press, keeps history, and refuses deltas that contain secrets.

## How it relates to billion-context

Pleat was inspired by [billion-context](https://github.com/ranxianglei/billion-context), which keeps coding-agent sessions running for weeks by compressing their traffic through a local proxy. Pleat takes a different route to a related problem:

| | billion-context | Pleat |
|---|---|---|
| Mechanism | Local proxy compresses model traffic | The assistant writes state into a file you own |
| Sees your traffic | Yes, every request | No; there is no proxy |
| Works in chat apps | No (the proxy can't reach them) | Yes: Claude, ChatGPT, Gemini, anything you can paste into |
| Output | Compressed context inside one session | A portable, human-readable file for any session, app or vendor |
| Strength | Automatic, cache-aware, transparent compression | Lossless rules and values, provenance, cross-vendor handoff |

They solve different halves and can run together. More in [docs/DESIGN.md](docs/DESIGN.md).

## Develop

```bash
npm ci
npm run typecheck && npm run build && npm test && npm run check:assets
npm run package:skill   # release/pleat-skill.zip for claude.ai and ChatGPT uploads
```

`dist/` is committed so the Claude Code plugin and Gemini CLI extension run straight from a clone; CI fails if it is stale. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE) © 2026 Himanshu Maurya
