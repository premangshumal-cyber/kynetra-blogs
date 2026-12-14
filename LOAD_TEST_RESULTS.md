# Controlled load results

> **[14 December 2026 review](docs/RELEASE_REVIEW_20261214.md)** · All 925 loopback candidate requests succeeded. The 100-client burst reached p95 624.32 ms. No live load test was run.

All load ran on 127.0.0.1. The five equally represented routes were the homepage, archive, research projects, sitemap and an NTA search. Timings include the full response body. Every completed run returned zero HTTP failures.

| Target | Clients | Requests | Requests/s | p50 ms | p95 ms | p99 ms |
|---|---:|---:|---:|---:|---:|---:|
| Original reader | 1 | 25 | 17.6 | 29.64 | 158.09 | 442.41 |
| Static | 1 | 25 | 115.4 | 4.11 | 29.74 | 33.11 |
| Static | 10 | 100 | 195.6 | 40.97 | 90.77 | 117.12 |
| Static | 100 | 300 | 259.1 | 253.46 | 952.56 | 1073.81 |
| Static | 4 | 500 | 396.1 | 8.81 | 20.13 | 27.83 |

The stages used unequal durations and warmed the local filesystem. The 500-request run took 1.26 s and does not establish endurance. The 100-client spike ran for 1.16 s. Production received no load test. Higher concurrency scenarios in SCALABILITY_REPORT.md are models. Edge cache hit and miss behavior, long-duration stability and India-origin field metrics require separate measurements.

## Final release reruns

The intermediate staging candidate completed 925 requests with zero failures. Its one-client median was 5.21 ms against 36.72 ms for the reference. The final run shared the host with other verification jobs. It used the same five-route mix and a separate reference and candidate server.

| Final run | Requests | Requests/s | p50 ms | p95 ms | p99 ms |
|---|---:|---:|---:|---:|---:|
| Original, 1 client | 25 | 5.0 | 143.82 | 386.90 | 967.10 |
| Static, 1 client | 25 | 46.1 | 18.71 | 56.07 | 104.03 |
| Static, 10 clients | 100 | 241.7 | 37.33 | 67.95 | 80.22 |
| Static, 100 clients | 300 | 199.7 | 306.95 | 1284.29 | 1367.68 |
| Static, 4 clients | 500 | 319.9 | 10.11 | 28.98 | 34.83 |

All 925 final candidate requests returned successfully. The three reported runs show material variance across host conditions. A separate paced 60.18-second run sent 240 requests through the final Worker with only the static asset binding. All passed, including the homepage, archive, feed, sitemap, search, mobile API and a partial PDF. Full-handler p95 was 19.35 ms in that in-process exercise. Longer sustained traffic and geographically distributed tests remain open. No production stress traffic was generated.

## 12 December 2026 — production readiness audit

No new production stress traffic was generated. The audit made a bounded set of public DNS and HTTP requests. Existing local 925-request run and 100-client spike remain historical evidence; no new sustained or geographical load result is claimed.

[DNS audit evidence](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/48852948329) · [Integration PR #22](https://github.com/premangshumal-cyber/kynetra-blogs/pull/22)

## Reconciled release, 12 December 2026 IST

The local 100-client exercise served 300 requests with zero failures, p50 123.49 ms, p95 304.97 ms and p99 393.04 ms. The release receipt also contains the 1-, 4- and 10-client results.

[Release verification and outstanding gates](docs/PRODUCTION_READINESS.md)


## 13 December 2026 IST · post-correction verification

The sealed local candidate served 925 requests without failures. The 300-request burst at 100 clients recorded p95 174.08 ms. No live load test. See the [release review](docs/RELEASE_REVIEW_20261213.md).
