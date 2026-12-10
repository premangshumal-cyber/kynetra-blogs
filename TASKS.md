# Kynetra infrastructure upgrade

Development branch `infra/performance-upgrade` continues from `664a28d`. Production rollback reference at inspection was `c94cfd4`. The master specification has 24 sections.

| Workstream | Verified evidence and remaining work |
|---|---|
| Resource access | GitHub reports push/admin on this repository. Anonymous Git fetch works. Vercel lists kynetra.in on kynetra-blogs and an SSO-protected preview. Neon reports ADMIN on kynetra-production, Free organisation, 22 application tables. Cloudflare lists the account, zero matching zones and zero existing Pages projects. |
| Baseline | Original build succeeded. Node tests passed 42, skipped one driver test without a PostgreSQL listener. Production sitemap has 106 notice URLs. Browser baselines in progress. |
| Recovery | Isolated Neon recovery branch created from production at LSN 0/2724B68. Independent encrypted export, clean restore and private Blob inventory need verification. |
| Public delivery | Static HTML, feeds, sitemap, search, PDF integrity and cache rules in progress. |
| Publishing | Verify batching, archive transitions, correction/withdrawal, last-known-good failure recovery and Studio workflow. |
| Database | Verify plans and index costs on isolated data. |
| Security and cost | Verify public projections, private bypass, quota gates, provider plans and current commercial terms. |
| Acceptance | Verify visual parity, staged URLs, SEO, controlled local performance, release documents and rollback. |
| Production | Explicit approval required for DNS changes, destructive database operations and final migration. |
