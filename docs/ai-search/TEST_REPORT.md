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

## Controlled follow-up on 15 December 2026

The web tree was materialised from GitHub by SHA and checked against Git blob hashes. Node 22.24, fresh root and isolated worker installs, build and all 58 Node tests passed with a loopback PostgreSQL 17.12 server. No skips or failures on that run. Earlier PGlite-only runs skipped the native test. The worker check also passed after adding expired claim, retry cap, model failure, stale timestamp, competing worker, taxonomy rename and concurrent edit assertions.

With native pgvector 0.8.0, verified TLS and the pinned 384-dimensional E5 model, a second CLI process respected a held session lock (344 ms). A cold start, 236 topics and one notice took 5.443 seconds. The idle CLI took 162 ms. Reindexing an edit took 2.557 seconds including model startup. A standalone load measured 2.354 seconds and a single topic embedding 29 ms. These are single lab observations. No unattended job ran.

Chromium 158 passed the 20-width discovery suite, notification checks and workflow checks on disposable data. Lighthouse 13.8.0, local ten-notice PhD homepage, one run per layout, measured performance/accessibility/SEO 100/100/100 on both. Mobile LCP 1.36 s, CLS 0.0195, TBT 6.5 ms. Desktop LCP 0.346 s, CLS 0, TBT 0 ms. Different fixtures and timing prevent a direct comparison with the older Lighthouse score of 76. See RESPONSIVE_VERIFICATION.md for a paired delayed-module experiment. No field INP, CDN cache efficiency or sustained throughput claim.

### Hosted Studio acceptance at 00c5b96

Tested authenticated Studio HTTP operations on dpl_6V4XXzYymFbF8AGMUxPvRVveJtMY. Publishing moved public counts from 267 to 268 with one pending job. The unique title was searchable before indexing. The offline worker processed the isolated fixture using real E5 and public IISER Pune PDFs. Locked revision-checked transactions transferred results to the preview. A current vector and PDF term were verified. Title editing removed the old match. Changing the official PDF URL replaced the scorecard passage with new evidence containing “vulnerable”. Active and archive views diverged correctly. Draft withdrawal excluded the fixture from both. A deliberate local encoder failure was reflected as a failed hosted job. Studio single-notice retry queued it and the worker recovered it. One status read timed out, so the database state was checked before resuming. Final withdrawal and cleanup returned the fixture to 267. The temporary access link, account and session were removed.

This exercised hosted Studio APIs and public routes with an operator bridge. Direct PostgreSQL DNS from this workspace failed, so native CLI execution was tested separately on loopback. Protected hosted binary upload and the continuous queue are unverified. Browser-driven PDF upload and the generic retry control were exercised locally. No production write occurred.

The privacy follow-up passed a fresh build, all 58 tests with the loopback PostgreSQL service, and all three Chromium suites. The shared reader checks now cover the privacy headers with metrics explicitly enabled in disposable data. Recheck the latest commit's hosted CI status directly on PR 30.

### Responsive test follow-up

GitHub runs 49579389952 and 49580440361 passed Firefox, Edge and the server tests. Chromium failed the link hit test for /privacy when switching from 375 to 1440 px. Stressing the switch locally also timed out waiting for the bottom of the page. The test scrolled using a height measured before the asynchronous dock change had necessarily completed. It now explicitly waits for the mounted phone dock or its desktop removal. The bottom, link centre hit tests, reduced motion and absence of the floating Top button remain mandatory. Local Chromium passed 20 consecutive 375/1440 cycles and a fresh normal run. No product styling changed. Use the CI run for the new branch head for final hosted status.
