# Pleat

The **pleat** skill and the `pleat_*` tools keep long work lossless across sessions and apps. A pleat is one Markdown file in `.pleat/` holding the goal, the user's rules, corrections, decisions and who made them, exact values, and one NEXT step.

- When the user says "press", "pleat this" or "/pleat", or a decision is settled or a deliverable finished, activate the pleat skill and press the changes with `pleat_press`.
- When the user wants to continue saved work, use `pleat_list` and unfold the pleat they mean with the skill.
- When the user wants to move the work to another chat or agent, use the skill's pass steps and `pleat_pass`.

Never put passwords, API keys or tokens in a pleat. Do not load a pleat the user didn't ask for.
