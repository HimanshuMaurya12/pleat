# Platform guide

Every integration teaches the assistant the same three verbs (**press**, **pass**, **unfold**) and the same file format. They differ only in where the pleat is stored and what does the merging.

| Platform | Package | Storage | Merging |
|---|---|---|---|
| Claude Code | Plugin (skill, commands, hooks, MCP) | `.pleat/` in the project | MCP `pleat_press` |
| Gemini CLI | Extension (skill, MCP, context) | `.pleat/` in the workspace | MCP `pleat_press` |
| Codex | Skill + MCP server | `.pleat/` in the repo, or `~/.pleat` | MCP `pleat_press` |
| Other Agent Skills tools | Skill (+ MCP server where supported) | `.pleat/` | MCP, or the assistant edits the file |
| Claude chat | Skill | A file or document in the chat | The assistant, following the skill |
| ChatGPT | Skill (workspace plans) or instructions | A file in the chat, or delta blocks | The assistant |
| Gemini app | Instructions | Delta blocks, full pleat on pass | The assistant |
| Any other chat | Paste-in prompt | Delta blocks, full pleat on pass | The assistant |

> Until `pleat-cli` is published on npm, use `npx -y github:HimanshuMaurya12/pleat` wherever this guide says `npx -y pleat-cli`. Node.js 20 or newer is required for the CLI and MCP server; chat apps need nothing installed.

---

## Claude Code

```text
/plugin marketplace add HimanshuMaurya12/pleat
/plugin install pleat@pleat
```

Restart the session. You get:

- **The pleat skill.** Claude uses it when you say "press", "pleat this", "pass" or "unfold".
- **Commands:** `/pleat:press [note]`, `/pleat:pass [target]`, `/pleat:unfold [pleat]`, `/pleat:status`.
- **MCP tools** (`pleat_*`), storing pleats in `<project>/.pleat/`.
- **SessionStart hook.** When the project has pleats, Claude is told their titles and NEXT steps (not their contents), so "continue where we left off" works without loading anything unasked.
- **PreCompact hook.** When Claude Code compacts a long session, the summary is instructed to keep your rules, corrections and exact values word for word, keep decisions with who made them, and end with one NEXT step. Compaction is never blocked.

Commit `.pleat/` if your team should share the state, or add it to `.gitignore` if it is personal. The `.pleat/.history/` folder holds earlier versions for `pleat diff`; it is safe to ignore in git.

## Gemini CLI

```bash
gemini extensions install https://github.com/HimanshuMaurya12/pleat
```

The extension bundles the skill, the MCP server (pointed at the workspace's `.pleat/`) and a short context file. Gemini CLI activates skills itself when a request matches, and asks for your consent the first time: just say "press this" or "unfold the rate limiter pleat".

Prefer the skill alone? `npx -y pleat-cli install agents` copies it to `~/.agents/skills`, which Gemini CLI also reads.

## Codex

```bash
npx -y pleat-cli install agents            # skill → ~/.agents/skills/pleat
codex mcp add pleat -- npx -y pleat-cli mcp
```

Mention the skill with `$pleat` (for example `$pleat unfold .pleat/rate-limiter.md`) or just ask for a press. To share the skill with everyone who clones a repo, run `npx -y pleat-cli install project` there instead; it writes `.agents/skills/pleat/`.

The MCP server stores pleats in `./.pleat` when Codex starts it from a repo root, or `~/.pleat` otherwise. To fix the location, add `--dir /path/to/.pleat` after `mcp`.

## Other Agent Skills tools

Any tool that reads the [Agent Skills](https://agentskills.io) format can use the skill folder as is:

```bash
npx -y pleat-cli install project     # .agents/skills/pleat in this repo
npx -y pleat-cli install agents      # ~/.agents/skills/pleat for your user
npx -y pleat-cli install claude      # ~/.claude/skills/pleat
npx -y pleat-cli install gemini      # ~/.gemini/skills/pleat
```

If the tool supports MCP, register `npx -y pleat-cli mcp` as a stdio server for the merge, check and history tools.

## Claude (web, desktop and mobile)

1. Download `pleat-skill.zip` from the [latest release](https://github.com/HimanshuMaurya12/pleat/releases/latest), or build it with `npm run package:skill`.
2. Make sure code execution is on: **Settings → Capabilities → Code execution and file creation** (called "Create and edit files" in the newer settings layout). On Team and Enterprise plans, an owner enables skills for the organization.
3. Go to **Customize → Skills**, click **+**, choose **Create skill → Upload a skill**, and select the zip.

Then, in any chat: "press" to start a pleat; "pleat pass" when the chat gets long; paste the handoff into a new chat. Claude keeps the pleat as a file in the chat, or as a document when a document tool is available.

## ChatGPT

**Business, Enterprise, Edu and Healthcare workspaces** support skills: in the sidebar select **Plugins**, open the **Skills** tab, choose **Upload from your computer**, and select `pleat-skill.zip`.

**Any plan:**

- **In a Project:** paste [prompts/portable.md](../prompts/portable.md) into the Project's instructions. Every chat in the Project then knows how to press, pass and unfold.
- **As a custom GPT:** create a GPT and paste [prompts/portable.md](../prompts/portable.md) into **Instructions** (it is under the 8,000-character limit). Suggested conversation starters: "Press this", "Pleat pass", "Unfold this pleat:".
- **One chat:** paste the prompt as your first message.

Without file tools, ChatGPT ends replies with a short **Pleat delta** block after each press, and prints the whole pleat when you say "pleat pass". To keep a file on your own machine in sync, save the deltas and run `pleat press <pleat> --delta delta.md`.

## Gemini app

Create a Skill (Gems were renamed Skills) at [gemini.google.com](https://gemini.google.com): name it **Pleat** and paste [prompts/portable.md](../prompts/portable.md) as its instructions. Start chats about long work from that Skill, then use "press", "pleat pass" and "unfold" as usual.

## Any other assistant

Paste [prompts/portable.md](../prompts/portable.md) (or the output of `pleat prompt`) as the first message. It is plain instructions with no tool requirements, so it works with any capable model, local ones included.

## Moving work between vendors

```text
Claude chat ── "pleat pass" ──▶ paste into ChatGPT ── "pleat pass" ──▶ save as .pleat/x.md ──▶ /pleat:unfold .pleat/x.md in Claude Code
```

The handoff for chat apps always contains the full pleat plus an instruction to keep it current. For coding agents it's one command: `/pleat:unfold <file>` (Claude Code), `$pleat unfold <file>` (Codex), or "use the pleat skill to unfold <file>" (Gemini CLI). `pleat pass <pleat> --to <target>` prints either.
