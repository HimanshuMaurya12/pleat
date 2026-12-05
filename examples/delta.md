# Example delta

Press it into the rate-limiter example to see every kind of change at once:

```bash
cp examples/rate-limiter.md /tmp/rate-limiter.md
pleat press /tmp/rate-limiter.md --delta examples/delta.md --tool claude-code --dry-run
```

Everything above the first `##` heading is ignored by `pleat press`.

## Goal
- Status: Load test passes with 3 instances; ready for review.

## Decisions
- [user] Exempt internal service keys — they are already metered upstream.

## Facts
- Burst: 30
- Load test: scripts/load/rateLimit.k6.js

## Artifacts
- REPLACE: PR #412 => PR #412 — github.com/example/api/pull/412 — ready for review, load test included

## Next
- NEXT: Ask for review on PR #412 and update the API docs with the 429 behaviour.
- DROP: internal service keys
