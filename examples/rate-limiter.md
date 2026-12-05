---
pleat: 1
id: pl-8e41b0d6
title: API rate limiter
presses: 6
sessions: 3
updated: 2026-12-04
---

# API rate limiter

## Resume
This pleat is the complete, current state of this work; the earlier conversations are not available. Read all of it before replying. Follow **Rules** and **Corrections** in every reply. Use **Facts** exactly as written; never round or "correct" them. Don't propose anything in **Superseded** again unless the user brings it up. Start from **Next**. Keep pressing new state into this same pleat as the work continues.

## Goal
- Goal: Add per-key rate limiting to the public API without a new service.
- Status: Token bucket in middleware works locally; Redis store written, untested under load.

## Rules
- "No new runtime dependencies without asking."
- "Every change ships with a test."
- "Use the existing logger, never console.log."

## Corrections
- Put the limiter in each route handler → user wants one middleware in src/middleware/rateLimit.ts.

## Decisions
- [user] Token bucket, not sliding window — bursts are expected from batch clients.
- [accepted] Store buckets in the existing Redis — already deployed, avoids a new service.
- [user] Return 429 with a Retry-After header in seconds.

## Facts
- Limit: 100 requests per minute per API key
- Burst: 20
- Redis key format: rl:{apiKey}:{route}
- Middleware: src/middleware/rateLimit.ts
- Test command: npm test -- rateLimit
- Redis URL: from REDIS_URL; value [secret removed: re-enter it]

## Superseded
- Limit: 60 → 100 requests per minute — product asked for headroom.
- In-memory store → Redis — multiple instances behind the load balancer.

## Artifacts
- PR #412 — github.com/example/api/pull/412 — draft, middleware and unit tests

## Next
- NEXT: Write a load test with 3 instances against local Redis and confirm the 100/min limit holds per key.
- OPEN: Should internal service keys be exempt?

## Log
- #1–#5 2026-12-01..03 claude-code — design, middleware, unit tests, Redis store.
- #6 2026-12-04 codex — limit 60 → 100, Retry-After decision, load test is next.
