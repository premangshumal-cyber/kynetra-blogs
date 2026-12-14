# Studio performance audit · 14 December 2026

## Method

Chromium ran built assets on loopback. The isolated PGlite server exercised real handlers, same-origin cookies and password hashing with empty content. We counted application query calls, including calls inside transactions, excluding transaction protocol overhead. The separate delay fixture intercepted all requests. No repeated authentication ran on hosted environments.

| Scenario | API calls before → after | SQL calls before → after |
|---|---|---|
| Administrator manual | 3 → 3 | 6 → 6 |
| Named editor manual | 3 → 3 | 12 → 12 |
| Administrator restore | 3 → 2 | 9 → 6 |
| Named editor restore | 3 → 2 | 12 → 8 |
| Ten rapid activations, simulated | 30 → 3 | No SQL in simulation |

The anonymous initial probe adds one request to a fresh manual visit. Manual counts include login, summaries and overview. A restored session can reuse the first response. Each eliminated snapshot saves a clock read, an article summary query and a campaign query. A named session also saves a user lookup. A normal manual login still incurs the original SQL cost. The two-connection pool, transaction boundaries and authorization checks remain intact.

## Time to first dashboard metrics in milliseconds

| Build and identity | Fresh context samples | Warm median | Warm max |
|---|---|---|---|
| Original administrator | 87, 111 | 75 | 81 |
| Feature administrator | 102, 83 | 79.5 | 193 |
| Original named | 245, 230 | 234 | 240 |
| Feature named | 230, 304 | 240 | 455 |
| Login-only administrator | 102, 78 | 73 | 97 |
| Login-only named | 238, 235 | 237.5 | 370 |

The timer begins before Playwright clicks. Baseline has four warm samples per identity, candidates have eighteen each. Fresh contexts reuse the browser process. Each named candidate used two independent fixtures of ten to respect the rate limit. These small runs show no consistent single-click speedup. The measured improvement concerns immediate feedback, repeated clicks and restoration work.

Submit to busy DOM state peaked at 1.2 ms on the feature and 2.9 ms on the independent fix. A separate feature trace reached a second animation frame at 29.6 ms for both forms. This estimates a rendering opportunity. No long task or unexpected layout shift was observed in those two traces. Field CLS, INP, section switching, large-list latency and first painted pixels remain unverified.

In one Resource Timing sample per mode, administrator requests took 5/4/10/15 ms before and 5/3/8/11 ms after. Named requests took 3/124/9/6 and 2/177/4/5 ms. Order was probe, login, summaries, overview. Loopback timings include HTTP and server processing. No separate hosted SQL, Neon wake or Vercel cold-start attribution was available. Production log counts provided no usable timing breakdown.
