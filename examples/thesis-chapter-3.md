---
pleat: 1
id: pl-3c9a7f21
title: Thesis chapter 3 rewrite
presses: 4
sessions: 2
updated: 2026-12-05
---

# Thesis chapter 3 rewrite

## Resume
This pleat is the complete, current state of this work; the earlier conversations are not available. Read all of it before replying. Follow **Rules** and **Corrections** in every reply. Use **Facts** exactly as written; never round or "correct" them. Don't propose anything in **Superseded** again unless the user brings it up. Start from **Next**. Keep pressing new state into this same pleat as the work continues.

## Goal
- Goal: Rewrite chapter 3 so the method section matches the final experiments.
- Status: 3.1 and 3.2 are final; 3.3 has an outline and half a results paragraph.

## Rules
- "Use British spelling."
- "Never cite a preprint if a published version exists."
- "Keep every paragraph under 150 words."

## Corrections
- Wrote "dataset" as one word in captions → user wants "data set" everywhere.
- Rounded the F1 score to 0.87 → user wants the exact 0.8734 in tables, 0.873 in prose.

## Decisions
- [user] Drop the ablation table — reviewers found it confusing.
- [accepted] Merge 3.4 into 3.3 — fewer forward references.
- [user] Report results on the held-out split only.

## Facts
- Batch size: 64
- Epochs: 50
- F1 (held-out): 0.8734
- Repo: github.com/example/thesis
- Overleaf: overleaf.com/project/abc123
- Submission deadline: 2027-01-15

## Superseded
- Batch size: 32 → 64 — re-ran with more memory.
- Report both splits → held-out only — the validation split leaked into tuning.

## Artifacts
- chapter3.tex — overleaf.com/project/abc123 — 3.1–3.2 final, 3.3 in progress
- results.csv — repo: results/final/results.csv — final numbers [re-attach]

## Next
- NEXT: Finish the 3.3 results paragraph from results.csv, then cut it to under 150 words.
- OPEN: Should figure 3.2 use a log scale?
- UNRESOLVED: Epochs — 50 in train.yaml vs 40 in the advisor's notes.

## Log
- #1–#3 2026-12-01..03 claude — goal, rules, 3.1 and 3.2 decisions, first facts.
- #4 2026-12-05 chatgpt — +1 correction, batch size 32 → 64, 3.4 merged into 3.3.
