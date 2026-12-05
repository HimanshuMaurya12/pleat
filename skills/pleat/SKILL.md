---
name: pleat
description: Keep long AI work lossless across chats, apps and agents. Press decisions, rules and exact values into one pleat file; unfold it anywhere. Use on /pleat, press, pass or unfold.
license: MIT
---

# Pleat

A **pleat** is one Markdown file that holds the working state of one thread of work: the goal, the user's rules, corrections, decisions and who made them, exact values, and the single next step. You keep it current by **pressing** small deltas into it while details are still word-for-word in the conversation. Any assistant in any app can **unfold** it and continue without loss.

Why pressing early matters: long chats get summarized automatically by most apps, and summaries paraphrase. Rules, corrections and exact values are what get lost first. A pleat captures them before that happens, and a fresh session that starts from a pleat is far smaller than the conversation it replaces.

Be honest about limits. You cannot see token counts, so never report tokens or percentages saved. Pressing does not shrink the current conversation; the saving comes when work continues from the pleat in a new session.

## Commands

| User says | You do |
|---|---|
| `/pleat`, "press", "pleat this" | **Press** what changed since the last press. |
| "pleat pass", "hand this off", "move to a new chat" | Press, then **pass**: produce the handoff for the next app or session. |
| "pleat unfold <pleat>", or pastes a pleat | **Unfold** it and continue from NEXT. |
| "pleat status" | Show title, press count, NEXT, open and unresolved items. |
| "pleat off" | Stop pressing on your own in this session. |

Once a pleat is active in a session, press on your own at milestones: a decision settled, a deliverable finished, a correction made, a topic closed. Never in the middle of a task, and not more often than every few exchanges. One pleat per thread of work; an unrelated topic gets its own.

## Where the pleat lives

Use the first option available in this session, and keep using it:

1. **Pleat MCP tools** (`pleat_new`, `pleat_read`, `pleat_press`, `pleat_check`, `pleat_diff`, `pleat_pass`). Send deltas to `pleat_press`; it merges, validates, keeps history and refuses secrets.
2. **A file in the workspace.** `.pleat/<slug>.md` in the project (coding agents), or a file you create and send (chat apps with file tools). Apply each delta by editing the file in place, following the merge rules below. If the `pleat` command is installed, `pleat press <file> --delta <delta-file>` does the merge and `pleat check <file>` validates.
3. **A document or artifact tool.** One document titled `Pleat — <title>`, updated in place.
4. **Nothing.** Put each delta in a fenced block at the end of your reply under the heading **Pleat delta**, and the full pleat in one fenced block on pass. Say once, on the first press, that nothing is saved outside the conversation.

## Format

```markdown
---
pleat: 1
id: pl-<8 random hex characters>
title: <thread of work>
presses: <n>
sessions: <n>
updated: <YYYY-MM-DD>
---

# <title>

## Resume
This pleat is the complete, current state of this work; the earlier conversations are not available. Read all of it before replying. Follow **Rules** and **Corrections** in every reply. Use **Facts** exactly as written; never round or "correct" them. Don't propose anything in **Superseded** again unless the user brings it up. Start from **Next**. Keep pressing new state into this same pleat as the work continues.

## Goal
- Goal: <the real objective, one line>
- Status: <where things stand, one or two lines>

## Rules
- "<how the user wants the work done, in their words>"

## Corrections
- <what the assistant did> → <what the user wanted instead>

## Decisions
- [user] <decision> — <why>
- [accepted] <decision the assistant proposed and the user agreed to> — <why>

## Facts
- <Key>: <exact value>

## Superseded
- <old> → <new> — <reason>

## Artifacts
- <name> — <link or path> — <latest state> [re-attach]

## Next
- NEXT: <one concrete action>
- OPEN: <question the user hasn't answered>
- UNRESOLVED: <two sources disagree: version A vs version B>

## Log
- #<n> <YYYY-MM-DD> <app or agent> — <what this press changed>
```

A section with nothing in it reads `None.` The full contract is in `references/SPEC.md`.

## Press

1. **Scope.** First press: the whole conversation from the first message, read in order, not from the recent end. Later presses: only what happened since the last press. If the last press is no longer visible (the conversation was summarized), read the pleat and press whatever is still visible that it doesn't hold.
2. **Extract.**
   - Copy **word for word**: the user's rules, corrections, and exact values (numbers, names, versions, paths, URLs, IDs, commands, dates), plus small code the user approved.
   - Summarize only discussion and reasoning.
   - Anything larger than about 40 lines goes into a file or artifact, listed under Artifacts.
3. **Reconcile.**
   - The user's latest word wins; the replaced version goes to Superseded as `old → new`.
   - `[user]` means the user decided. `[accepted]` means you proposed it and the user clearly agreed. A suggestion the user never answered is `OPEN:` in Next, not a decision.
   - Two sources disagree and nobody said which wins: write both as `UNRESOLVED:`. Ask the user only if the next step depends on it.
4. **Write the delta.** Same `##` headings, only the changed lines. Leave out front matter, Resume and Log; they are maintained for you. Delta syntax:
   - `- text` adds a line (duplicates are skipped).
   - `- Key: value` in Goal, Facts or Next replaces the line with the same key. A new `- NEXT:` replaces the old one. Changed Facts are moved to Superseded automatically.
   - `- REPLACE: <old text> => <new text>` replaces the line containing the old text.
   - `- DROP: <text>` removes the line containing the text, for example an answered `OPEN:`.
5. **Apply it** with the storage option above. When editing a file by hand, also add 1 to `presses`, set `updated`, and add one Log line.
6. **Check the gaps.** Read the pleat as a fresh assistant with nothing else: could you act on NEXT without asking anything? Fill gaps from the conversation; if the conversation doesn't hold the answer, add an `OPEN:` question. Never invent.
7. **Secrets.** Never write passwords, API keys, tokens, private keys or card numbers. Write `[secret removed: re-enter it]`.
8. **Report** in one line, not the whole pleat: `Pressed #<n> → <pleat>: <what changed>.`

**Budget:** keep the body under about 2,000 words. When it grows past that, compress older Log lines, then Goal narrative, then move bulky Facts into a linked artifact. Never drop Rules, Corrections, Decisions or Facts.

## Pass

Suggest a pass once, at a natural break, when the session is clearly long: many long exchanges, big pastes or files, the user mentions limits or slowness, or earlier details seem to have been summarized away. Then:

1. Press.
2. Produce the handoff:
   - **Next session is a chat app** (Claude, ChatGPT, Gemini or any other): one block the user pastes as the first message of a new chat. It contains the full pleat, plus an instruction to read it, confirm the goal and NEXT in at most four lines, and keep it current with "Pleat delta" blocks. With the MCP tools, `pleat_pass` writes this for you.
   - **Next session is a coding agent:** the command to type: `/pleat:unfold <file>` in Claude Code, `$pleat unfold <file>` in Codex, or "use the pleat skill to unfold <file>" in Gemini CLI.
3. List any files under Artifacts marked `[re-attach]`.

## Unfold

1. Load the pleat: through `pleat_read`, a file path, a pasted block, or a document link. If you can't load it, say so and ask for it. Never rebuild it from memory.
2. Reply in at most four lines: the goal, the NEXT step, files to re-attach, any UNRESOLVED item. Then do NEXT if it is clear.
3. From then on, follow Resume and keep pressing into the same pleat. On the first press of this session, add 1 to `sessions` (with the MCP tools, pass `new_session: true`).
