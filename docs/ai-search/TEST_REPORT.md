# Verification report · 15 December 2026

| Check | Evidence |
| --- | --- |
| Baseline 327bc69 | npm ci and build passed. Unit tests 47 passed and one native PostgreSQL test skipped locally. Original Chromium notification and publishing suites passed. |
| Revised application d55d22e | npm build passed. Local Node 24.24.0 with test concurrency two, 55 passed, zero failed, one native PostgreSQL test skipped. CI uses Node 22 with a PostgreSQL 17 service. |
| GitHub | [Run 49561068313](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/49561068313) succeeded for verify, Firefox on Ubuntu and Edge on Windows. Compatibility jobs run workflow checks. |
| Additional Chromium | scripts/discovery-check.mjs passed 17 widths, request counts, query restoration, PDF interaction, bookmarks, Studio control visibility and toggles. The new script is a manual validation step. |
| Worker | scripts/discovery/check.mjs passed isolated queue, duplicate vector avoidance, retry and backoff, failed model, restricted-source rejection, private visibility, snapshot restore and invalidation. Network retrieval and OCR were exercised during the preview backfill. |
| Regression | scripts/notification-check.mjs and scripts/workflow-check.mjs passed. Includes PDF upload, extraction, search, publication, archive, role isolation, contact, ads, page revisions, SEO, snapshot, progressive navigation, offline copy and no-JS checks. |
| Preview | All 16 requested routes and the five examples returned HTTP 200. Confirmed Bengali, Hindi, sorted category, location, page two and contradictory GATE queries. Verified page-one PDF evidence and private search headers. |
| Production audit | Read-only checks of the same 16 baseline URLs returned HTTP 200. The mobile bundle had a JavaScript MIME type and ads.txt matched the supplied publisher entry. |

A first local parallel run during model encoding stopped one test process without an assertion. Its individual rerun passed. The final limited-concurrency suite and hosted CI passed. First hosted search returned HTTP 500 because the wire driver encoded a JSON parameter twice. Casting through text fixed the binding, and the final read now retries conventional search on discovery failure.

## Performance

Local Chromium Lighthouse trials used an empty disposable catalogue and identical harness settings. Values are single observations and do not represent production or field data.

| Layout | Timing | Performance | Accessibility | SEO | LCP | CLS | TBT |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Mobile | Before | 76 | 100 | 100 | 1.21 s | 0.951 | 28.5 ms |
| Mobile | After | 76 | 100 | 100 | 1.20 s | 0.951 | 14 ms |
| Desktop | Before | 100 | 100 | 100 | 0.34 s | 0.001 | 0 ms |
| Desktop | After | 100 | 100 | 100 | 0.32 s | 0 | 0 ms |

Mobile layout shift varied greatly. One intermediate trial scored 97 with zero CLS. The high baseline and final CLS warrant investigation on a representative hosted device. The after trial preceded the last topic expansion and excerpt hit-area adjustment. The final application passed the full responsive suite.

A separate loopback HTTP comparison used the same 267-record snapshot in PGlite. First and repeated home reads measured 111 and 40 ms before, 56 and 25 ms after. The Geography example took 110 and 114 ms before, 72 and 55 ms after. Five concurrent requests completed in 531 ms before and 281 ms after, all successful. The independent 30-query search-only run measured a median of 38.5 ms and p95 of 137 ms, excluding network, SSR and model encoding. These are small, environment-specific samples. Hosted cache hit rate, field latency, sustained concurrency and provider-wide consumption were not measured.

Online provider failure and quota-exhaustion scenarios are inapplicable to this offline-only build. The application has no inference endpoint. Missing discovery schema, disabled search, rate counters, invalid vectors or model identity, stale revisions, missing PDFs, failed embedding, retry, and conventional access were checked locally. Loss of the primary database remains a site dependency.
