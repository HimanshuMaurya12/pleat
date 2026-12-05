---
description: Press what changed since the last press into this project's pleat
argument-hint: "[pleat] [note]"
---

Use the pleat skill to **press** now.

Pleat to press into: $ARGUMENTS (if empty: the only pleat in `.pleat/`; if there are several, the one this session unfolded; if there is none, create one with `pleat_new`, titled after the work in this session).

Write a delta containing only what changed since the last press, following the skill's press steps, and send it with the `pleat_press` tool (`tool: "claude-code"`). If the pleat MCP tools are not available, edit the file in `.pleat/` directly, following the skill's merge rules. Reply with the one-line receipt and any check warnings.
