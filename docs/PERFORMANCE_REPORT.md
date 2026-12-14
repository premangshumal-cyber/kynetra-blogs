# Performance baseline — 2026-12-10

> **[14 December 2026 review](RELEASE_REVIEW_20261214.md)** · Retain the historical baseline below. The current comparison uses main 4648a0c and the 130-notice restored dataset.

Production commit: c94cfd468cd61490cfe708b0b70d999e655d0724. Vercel deployment READY, Singapore sin1. Neon AWS Singapore, production branch. 106 published-state and 5 deleted-state records; 287 classification terms, 724 links, 4 verified documents, 22 tables. Logical size 33,841,152 bytes. History retention 21,600 seconds; this is not an independent backup.

Public routes rewrite to api/reader, which obtains activeDatabase before rendering. Existing CDN TTL is supplied by renderer. Existing database client max=2, prepare=false. Existing search uses separate normalized vectors and relationship subqueries; existing combined GIN index may not match those expressions. Measure before adding indexes.

Sequential scans (cumulative, reset time unknown): terms 108851, links 31683, opportunities 26938, campaigns 9336. These are not latency measurements.

Release gates: capture actual desktop/mobile light/dark screenshots; verify independent secure backup and restoration; measure baseline latency, Lighthouse and query plans; verify provider commercial terms and quotas. No production changes, paid services, DNS changes or load tests authorized by this baseline. No capacity or speedup claims established.

## Reconciled release, 12 December 2026 IST

The 130-notice generation used 57 distinct SQL queries. In a bounded 100-client loopback test, 300 requests completed with no HTTP errors and 304.97 ms p95. Production received only normal read-only verification requests.

[Release verification and outstanding gates](PRODUCTION_READINESS.md)
