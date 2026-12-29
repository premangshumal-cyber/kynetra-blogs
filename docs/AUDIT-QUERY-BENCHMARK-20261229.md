# Grouped AI search term projection · isolated benchmark

The grouped query filters candidates before aggregating linked subjects and terms. The legacy projection used two correlated term joins for each row. No change to eligibility or revision-bound score semantics is intended. Deterministic term order uses kind, name and ID; empty subjects remain an empty array, and empty term strings retain the existing `concat_ws` behavior.

`node scripts/audit-discovery-benchmark.mjs` creates a disposable PGlite database with 299 synthetic notices (123 current, 176 expired), 480 terms and 1,794 links. It compares complete projected rows against the old correlated query (same deterministic term ordering), then runs 30 interleaved warmed queries per variant. Unit/integration regression also compares ranked IDs, filters, exact title, empty tags, archive and exclusion of drafts, deleted and future records. Three targeted tests passed. No production data was retrieved.

| Synthetic scenario | rows | run 1 baseline → grouped p50 / p95 (ms) | run 2 baseline → grouped p50 / p95 (ms) |
|---|---:|---|---|
| Current, geography | 123 | 35.89 → 23.55 / 138.44 → 49.84 | 38.35 → 23.34 / 119.00 → 42.87 |
| Archived, geography | 176 | 100.67 → 29.56 / 371.34 → 256.24 | 37.17 → 21.86 / 80.02 → 42.27 |
| PhD, Delhi | 30 | 20.68 → 17.16 / 46.09 → 184.79 | 11.12 → 8.53 / 20.28 → 18.22 |

The filtered p95 regressed in the first run but improved in the second. Runtime contention is not established as the cause. This is synthetic local PostgreSQL-compatible evidence, not a typical production latency or end-to-end result. Require Node 22 CI, full ranking/result parity with a representative isolated snapshot, repeated real PostgreSQL plans, and no sustained restricted-query tail latency regression before release. Do not increase production traffic to benchmark.
