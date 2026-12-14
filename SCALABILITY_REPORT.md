# Scalability report

> **[14 December 2026 review](docs/RELEASE_REVIEW_20261214.md)** · Pages Preview reported 994 successful function requests and zero errors for the observed 24 hours. The optional Workers candidate still requires per-route measurement.

The first snapshot contains 106 notices, 661 build files and three verified public PDFs. Ordinary public pages read static assets. A filtered category query reads the context and that category’s shard. An all-category query can read all seven. Shard filtering is linear in the records scanned. PDF bandwidth and Worker invocations can become limiting before database compute.

| Simultaneous visitors | Modeled requests/s at one navigation per visitor per 30 s | Origin misses/s at an assumed 99% hit rate |
|---:|---:|---:|
| 100 | 3.3 | 0.033 |
| 1,000 | 33.3 | 0.33 |
| 10,000 | 333 | 3.3 |
| 100,000 | 3,333 | 33.3 |
| 1,000,000 | 33,333 | 333 |

The arithmetic excludes subresources, PDF transfers, repeated searches and geographically cold edges. The 99% hit assumption requires live evidence. At 100 clients the local candidate completed 259.1 requests/s with p95 of 952.56 ms. No higher concurrency was exercised. A 25 MiB file-size limit can block a future release. Anonymous queries that enter the Worker still consume request and CPU allowances. Keep the last good release available on publish failure.

The final candidate contains 774 files. Its measured 100-client local spike served 199.7 requests/s with p95 of 1.28 s and zero failures. A previous candidate reached 337.9 requests/s under different host conditions. Either figure is specific to a short local run. A static-assets-only test sustained four reads/s for one minute without a database. Worker daily allowances and cache behavior remain material limits in the larger scenarios above.

## 12 December 2026 — production readiness audit

Current generator routes ordinary HTML through Pages Functions. Free allowance is 100,000 Worker/Function requests/day combined; the 50 million/7-day notification is not a free-tier control. The prior local 100-client spike is not evidence of one million simultaneous users. Direct static asset delivery, preserving search and legacy URL semantics, remains a production gate.

[DNS audit evidence](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/48852948329) · [Integration PR #22](https://github.com/premangshumal-cyber/kynetra-blogs/pull/22)

## Reconciled release, 12 December 2026 IST

Known assets and 54 canonical notice paths bypass Functions in this release. No-JavaScript compatibility retains dynamic routing on listing URLs. Neither the remaining dynamic share nor account traffic supports a production capacity guarantee.

[Release verification and outstanding gates](docs/PRODUCTION_READINESS.md)


## 13 December 2026 IST · post-correction verification

Ordinary local static reads used no database. The 100-client burst passed. Invocation consumption and large-scale capacity remain unverified. See the [release review](docs/RELEASE_REVIEW_20261213.md).
