# Controlled load results

All load ran on 127.0.0.1. The five equally represented routes were the homepage, archive, research projects, sitemap and an NTA search. Timings include the full response body. Every completed run returned zero HTTP failures.

| Target | Clients | Requests | Requests/s | p50 ms | p95 ms | p99 ms |
|---|---:|---:|---:|---:|---:|---:|
| Original reader | 1 | 25 | 17.6 | 29.64 | 158.09 | 442.41 |
| Static | 1 | 25 | 115.4 | 4.11 | 29.74 | 33.11 |
| Static | 10 | 100 | 195.6 | 40.97 | 90.77 | 117.12 |
| Static | 100 | 300 | 259.1 | 253.46 | 952.56 | 1073.81 |
| Static | 4 | 500 | 396.1 | 8.81 | 20.13 | 27.83 |

The stages used unequal durations and warmed the local filesystem. The 500-request run took 1.26 s and does not establish endurance. The 100-client spike ran for 1.16 s. Production received no load test. Higher concurrency scenarios in SCALABILITY_REPORT.md are models. Edge cache hit and miss behavior, long-duration stability and India-origin field metrics require separate measurements.
