# Grouped AI search term projection · isolated benchmark

The grouped query filters candidates before aggregating linked subjects and terms. The legacy projection used two correlated term joins for each row. No change to eligibility or revision-bound score semantics is intended. Deterministic term order uses term ID; empty subjects remain an empty array, and empty term strings retain the existing `concat_ws` behavior.

`node scripts/audit-discovery-benchmark.mjs` creates a disposable PGlite database with 299 synthetic notices (123 current, 176 expired), 480 terms and 1,794 links. It compares complete projected rows against the old correlated query (same deterministic term ordering), then runs 30 interleaved warmed queries per variant. Unit/integration regression also compares ranked IDs, filters, exact title, empty tags, archive and exclusion of drafts, deleted and future records. Three targeted tests passed. No production data was retrieved.

| Synthetic scenario | rows | run 1 baseline → grouped p50 / p95 (ms) | run 2 baseline → grouped p50 / p95 (ms) |
|---|---:|---|---|
| Current, geography | 123 | 35.89 → 23.55 / 138.44 → 49.84 | 38.35 → 23.34 / 119.00 → 42.87 |
| Archived, geography | 176 | 100.67 → 29.56 / 371.34 → 256.24 | 37.17 → 21.86 / 80.02 → 42.27 |
| PhD, Delhi | 30 | 20.68 → 17.16 / 46.09 → 184.79 | 11.12 → 8.53 / 20.28 → 18.22 |

These initial benchmark runs used a kind/name ordering. A representative preview replay exposed six ranking differences, so the implementation was corrected to term ID ordering, matching the original correlated aggregation on all 299 rows in both production and preview. The filtered p95 regressed in the first run but improved in the second. Runtime contention is not established as the cause. This is synthetic local PostgreSQL-compatible evidence, not a typical production latency or end-to-end result. Require Node 22 CI, full ranking/result parity with a representative isolated snapshot, repeated real PostgreSQL plans, and no sustained restricted-query tail latency regression before release. Do not increase production traffic to benchmark.

## Representative parity check

The initial real-preview replay covered 299 public rows and 918 current/archive query combinations (concepts, examples and exact titles). Changing term order to kind/name changed six results, so it was rejected. Read-only correlated aggregate comparisons on both production and isolated preview confirmed the original unsorted aggregation matches explicit term ID ordering for all 299 published rows in each database, with zero differences. The corrected projection preserves that ordering. Recheck complete ranked lists and PostgreSQL plans on the corrected implementation before merge.

Corrected term-ID projection: all 299 preview public rows match the original aggregate names and subject membership exactly. Therefore the six earlier phrase-order differences are eliminated at the projection level; the underlying scoring algorithm is unchanged. Three targeted regression tests passed again. A corrected 30-run synthetic comparison recorded p50/p95 (ms): current 25.64/49.28 → 15.72/45.71; archived 37.61/75.51 → 24.55/82.88; PhD/Delhi 11.20/20.32 → 7.72/15.03. The archived p95 remains variable. These are not production visitor measurements.

On the isolated hosted PostgreSQL preview, one read-only `EXPLAIN ANALYZE` per variant measured the complete candidate-term projection (not full requests):

| Scenario | rows | original → grouped execution ms | shared buffer hits |
|---|---:|---:|---:|
| Current | 123 | 19.136 → 1.848 | 1,952 → 78 |
| Archived | 176 | 26.780 → 2.273 | 2,810 → 76 |
| State / Kerala | 17 | 3.466 → 0.547 | 276 → 122 |
| Empty PhD / Delhi | 0 | 2.094 → 0.238 | 2 → 4 |

No live production load test was performed; no production data changed. The candidate projection returns identical IDs and terms, and tests preserve revision and visibility filtering. Keep the release gated on exact-head CI and recent combined-main verification.
