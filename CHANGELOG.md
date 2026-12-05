# Changelog

## 0.1.0 — 2026-12-05

First release.

- **Format:** Pleat format v1 ([docs/SPEC.md](docs/SPEC.md)): ten sections, provenance tags, delta syntax, and conformance rules P001–P011.
- **Skill:** portable Agent Skill for Claude, Claude Code, Codex, Gemini CLI and ChatGPT workspaces; paste-in prompt for any other chat.
- **CLI (`pleat`):** `new`, `list`, `show`, `press`, `diff`, `log`, `pass`, `check`, `stats`, `redact`, `install`, `prompt`, `mcp`, `hook`.
- **MCP server:** `pleat_list`, `pleat_read`, `pleat_new`, `pleat_press`, `pleat_check`, `pleat_diff`, `pleat_pass`.
- **Claude Code plugin:** commands, SessionStart and PreCompact hooks, bundled MCP server.
- **Gemini CLI extension:** skill, MCP server, context file.
- **Safety:** presses containing secrets are refused; `pleat redact` cleans files.
