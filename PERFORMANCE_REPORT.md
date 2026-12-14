# Performance report

> **[14 December 2026 review](docs/RELEASE_REVIEW_20261214.md)** · Loopback median was 3.05 ms on the candidate and 37.78 ms on main. Mobile Lighthouse scored 91 in the first run. See the dated review for limitations.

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

## Final candidate

The 25-request local sequential median fell from 143.82 ms to 18.71 ms in the last paired trial. Other checks were running concurrently on the host. The previous paired trial measured 36.72 ms to 5.21 ms. These samples include the whole response and do not measure end-user CDN latency.

| Final homepage Lighthouse trial | Score | LCP | CLS | TBT |
|---|---:|---:|---:|---:|
| Original mobile | 99 | 1.206 s | 0.00044 | 136 ms |
| Static mobile | 98 | 1.203 s | 0.00044 | 160 ms |
| Original desktop | 92 | 1.203 s | 0.00135 | 130 ms |
| Static desktop | 85 | 1.246 s | 0.00080 | 238 ms |

Both scores fell relative to their matched references in this last trial. The static mobile score met the target. The desktop score missed it. Scores varied across runs. Three remote homepage probes through the available network took 3.57–4.91 seconds to first byte. They returned consistent ETags and shared-cache directives but exposed no cache-status or age signal. Their location could not be verified as India. No sample establishes a sub-200 ms cached TTFB or a 99% hit rate.

The nationwide facet fix added one HTML file. All previously measured HTML, JSON, CSS, JS and PDF payloads remained byte-identical. The worker bundle and release descriptor changed.

## 12 December 2026 — production readiness audit

Fresh production runner probes measured elapsed time until response headers, not field TTFB: homepage 478 ms, NTA search 424 ms, research projects 454 ms, PDF 1413 ms. These are single observations from an unspecified runner location, not a paired post-migration benchmark. No verified LCP/CLS/INP or 99% hit rate for the integrated hosted release. The prior 98 mobile / 85 desktop Lighthouse results apply only to the earlier candidate.

[DNS audit evidence](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/48852948329) · [Integration PR #22](https://github.com/premangshumal-cyber/kynetra-blogs/pull/22)

## Reconciled release, 12 December 2026 IST

Loopback Lighthouse scored 99 mobile and 100 desktop. Hosted homepage fresh-connection and repeated header timings were 2,251, 73 and 32 ms. CDN hit ratio remains unmeasured. Full measurements and scope are in the release receipt.

[Release verification and outstanding gates](docs/PRODUCTION_READINESS.md)


## 13 December 2026 IST · post-correction verification

Local mobile LCP measured 1,508.61 ms and desktop 362.92 ms. CLS was zero. Nine responses totalled an estimated 72,969 compressed bytes. Field INP remains outstanding. See the [release review](docs/RELEASE_REVIEW_20261213.md).
