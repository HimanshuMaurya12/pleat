# Contributing

Thanks for helping. Issues and pull requests are welcome.

## Set up

```bash
git clone https://github.com/HimanshuMaurya12/pleat && cd pleat
npm ci
npm run typecheck && npm run build && npm test && npm run check:assets
```

Node.js 20 or newer.

## Layout

| Path | What it is |
|---|---|
| `src/` | TypeScript: parser, linter, press engine, secret scanner, store, CLI, MCP server, hooks |
| `test/` | `node:test` suites; `e2e.test.ts` runs the built CLI and a real MCP client |
| `skills/pleat/` | The Agent Skill (canonical instructions). `references/SPEC.md` is copied from `docs/SPEC.md` by the build |
| `prompts/portable.md` | Paste-in instructions for chat apps without skills (keep under 7,500 characters) |
| `integrations/claude-code/` | Claude Code commands and hooks, wired up by `.claude-plugin/plugin.json` |
| `gemini-extension.json`, `GEMINI.md` | Gemini CLI extension |
| `dist/` | Built bundle, **committed** so the plugin and extension run from a clone |
| `docs/` | Spec, platform guide, design notes |

## Rules of the road

- **Change the spec first.** Behaviour that touches the format starts in `docs/SPEC.md`, then `src/`, then the skill and the portable prompt.
- **Keep instructions in sync.** The Resume text must be identical in `src/spec.ts`, the skill, the prompt and the spec; `npm run check:assets` enforces it, along with the description length limits and the manifests' versions.
- **Commit `dist/`.** Run `npm run build` before committing; CI fails when `dist/` or `skills/pleat/references/` is stale.
- **No new runtime dependencies** without discussion; the bundle should stay self-contained.
- **Tests for behaviour changes**, especially in the press engine and the secret scanner (add both a positive and a false-positive case).

## Releasing

1. Bump the version in `package.json`, `.claude-plugin/plugin.json` and `gemini-extension.json`, and add a `CHANGELOG.md` entry.
2. `npm run build && npm run check:assets`, then commit and push.
3. Either push a `vX.Y.Z` tag, or publish a release for a new `vX.Y.Z` tag from the GitHub **Releases** page. Both run the release workflow, which attaches `pleat-skill.zip` to the release.
4. Publish to npm with `npm publish` (runs the full check first).
