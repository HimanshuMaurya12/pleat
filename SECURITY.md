# Security

## What Pleat touches

- **No network access.** The CLI and MCP server read and write local files only: the pleat store (`.pleat/` or `~/.pleat`) and, for `pleat install`, the skill folders you name. They make no network requests and collect no telemetry.
- **No model traffic.** Pleat is not a proxy; it never sees your prompts, responses or API keys.
- **Hooks** (Claude Code plugin) only read `.pleat/` in the project and print text; they never block or modify a session.

## Secrets

Pleats are meant to be shared and committed, so they must never hold credentials. Pleat helps, but cannot guarantee it:

- `pleat_press` and `pleat press` refuse deltas containing private keys, cloud and API tokens (AWS, GitHub, Anthropic, OpenAI, Google, Slack, Stripe, Hugging Face, npm), JSON Web Tokens, password or key assignments, and Luhn-valid card numbers.
- `pleat check` reports them as errors (P004); `pleat redact` replaces them with `[secret removed: re-enter it]`.
- Detection is pattern-based. Review pleats before sharing them, and treat any pleat that once held a secret as exposed.

## Reporting a vulnerability

Please open a [private security advisory](https://github.com/HimanshuMaurya12/pleat/security/advisories/new) rather than a public issue. You'll get a response within a week.
