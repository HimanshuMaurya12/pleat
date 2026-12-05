---
description: Press, then produce a handoff for another chat, app or agent
argument-hint: "[target: claude | chatgpt | gemini | generic | claude-code | codex | gemini-cli] [pleat]"
---

Use the pleat skill to **pass** this work on.

Arguments: $ARGUMENTS. The target is where the work continues next (default: `claude-code`, a fresh session in this project).

1. Press first, so the pleat holds everything from this session.
2. Get the handoff with the `pleat_pass` tool for that target (add `lean: true` if the user wants it short). Without the MCP tools, follow the skill's pass section.
3. For a chat target, show the handoff in one fenced block ready to paste. For a coding-agent target, show the one command to type.
4. List any `[re-attach]` artifacts.
