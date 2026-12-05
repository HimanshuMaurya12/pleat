# Design notes

## The problem

Every assistant has a context window, and every long session eventually fills it. Apps respond by summarizing earlier messages. Summaries are good at the gist and bad at three things that matter most in real work:

1. **Rules** the user stated once ("British spelling", "no new dependencies").
2. **Corrections**, which exist precisely because the assistant got something wrong before.
3. **Exact values** (numbers, paths, versions, dates), which a summary rounds or drops.

They also blur **provenance**: in a summary, the assistant's suggestion and the user's decision read the same.

## The idea

Make the important state explicit, small and portable, and write it **early**, while it is still word-for-word in context. That is a pleat:

- **Explicit:** ten fixed sections, each with a copy rule (verbatim or summarized).
- **Small:** a 2,000-word budget, enforced by the linter, with a defined order of what to compress first.
- **Portable:** Markdown that any assistant can read and any person can review, with no vendor-specific syntax.
- **Incremental:** deltas, not rewrites, so each press is cheap and reviewable, and history can be diffed.

## Why not a proxy, a vector store, or a summary?

| Approach | Why Pleat doesn't use it |
|---|---|
| Transport proxy (as in billion-context) | Excellent inside coding agents, but chat apps can't be routed through one, and the compressed state stays inside one session and one vendor. |
| Embeddings / retrieval memory | Good for recall across many documents; poor at guaranteeing that a rule or a number is applied every time. Pleat is small enough to be read in full. |
| One-shot "summarize this chat" handoff | Written at the end, often after the app has already summarized; it loses early rules and mixes suggestions with decisions. Pleat presses early and keeps provenance. |

## Inspiration and credit

Pleat was inspired by [billion-context](https://github.com/ranxianglei/billion-context) by ranxianglei, which showed how much a long coding session gains from deliberate compression. billion-context sits between the agent and the model API as a local proxy, folds older turns, and keeps the provider's prompt cache warm, all transparently.

Pleat shares the goal (long work without loss) and none of the mechanism:

- No proxy and no access to model traffic. The assistant writes the state; you own the file.
- It works where a proxy can't: hosted chat apps such as Claude, ChatGPT and Gemini.
- The output is a cross-vendor artifact, not a compressed context inside one session.
- It adds things a transport layer can't know: who decided what, which questions are still open, which sources conflict.

The two compose: billion-context can compress a coding session's traffic while Pleat keeps the decisions and values that should outlive it.

## Trade-offs

- **The assistant does the extraction.** Quality depends on the model following the skill. The linter catches structural mistakes (missing NEXT, untagged decisions, secrets, dangling references) but cannot judge whether a summary is faithful. Review presses for work that matters; `pleat diff` makes that quick.
- **Pressing costs a little output** in the current session. It pays back when the next session starts from the pleat instead of the whole conversation.
- **No automatic pressing outside the assistant.** Hooks can remind and can shape compaction, but they can't make the model write a press on its own.
