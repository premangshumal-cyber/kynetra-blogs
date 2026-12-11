# Performance report

The original branch builds from c94cfd4 plus the infrastructure changes through 664a28d. The comparison used the same restored dataset, the same host and the same public route mix. The reference rendered through PostgreSQL-compatible PGlite. The candidate read static assets and search shards from local disk. These are localhost measurements.

| Five-route sample, 25 sequential requests | Median full response | p95 full response | Requests/s |
|---|---:|---:|---:|
| Original reader | 29.64 ms | 158.09 ms | 17.6 |
| Static release | 4.11 ms | 29.74 ms | 115.4 |

This sample reduced median completion time by 86%. See LOAD_TEST_RESULTS.md for saturation behavior. It does not measure Indian CDN TTFB.

| Homepage Lighthouse 13.8.0 | Score | LCP | CLS | TBT |
|---|---:|---:|---:|---:|
| Original mobile | 92 | 1.207 s | 0.00045 | 345 ms |
| Static mobile | 96 | 1.208 s | 0.00045 | 218 ms |
| Original desktop | 75 | 1.370 s | 0.00135 | 379 ms |
| Static desktop | 79 | 1.297 s | 0.00135 | 316 ms |

One Chromium run per configuration used simulated throttling. Mobile LCP was effectively flat. Desktop missed the score target of 95. Field INP, multi-region cache hit rate, India-origin distributions and a 100× improvement have not been established. Historical production inventory is in docs/PERFORMANCE_REPORT.md.
