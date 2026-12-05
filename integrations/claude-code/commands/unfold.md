---
description: Load a pleat and continue from its NEXT step
argument-hint: "[pleat file, id or title]"
---

Use the pleat skill to **unfold** this pleat: $ARGUMENTS (if empty and `.pleat/` holds exactly one pleat, use it; if it holds several, list them and ask which).

Read it with the `pleat_read` tool, or from the file if the tools are not available. Follow its Resume section. Reply in at most four lines (goal, NEXT, files to re-attach, any UNRESOLVED item), then start on NEXT. On your first press in this session, pass `new_session: true`.
