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

## Verified checkpoint · 11 December 2026

- Production clone restored into a new local database with all 22 tables, 1,158 rows, indexes, constraints and sequence values checked. Independent encrypted archive and separate owner recovery identity saved. Three published PDFs were verified byte-for-byte.
- First Pages staging deployment succeeded. Revision cd1cd5e3d462ac320e18101cac44cfd0e878f8ccde77bfdb02dd84f52fb19b2a produced 661 files and 106 notices. Hosted homepage, search, archive and feeds returned 200. Hosted sitemap matched the generated XML byte-for-byte. Direct draft and internal index probes returned 404.
- The first hosted test exposed three gaps: Studio returned 503, the mobile API returned 404 and PDF ranges returned whole files. Branch fixes and staged retesting are in progress.
- First local visual comparison passed all 92 paired screenshots. Sequential full-response median was 29.64 ms before and 4.11 ms after. The 100-client local spike finished 300 requests without HTTP failures. Desktop Lighthouse scored 79, mobile 96. See the individual reports for conditions and limits.
- Created a separate Free Neon staging project. Seeded 106 public notices, 265 used terms, 719 links and three verified document references. Verified zero copied Studio sessions and zero copied enquiries. The Vercel infrastructure branch received a dedicated restricted database binding and independent Studio authentication.
- Full unit suite after range and mobile fixes: 45 passed, one skipped (native PostgreSQL driver fixture), zero failures. Dependency audit passed for the tested production lockfile.
- Still pending: native private object recovery, staging write/publish round trip, host-level PDF/mobile/Studio retest, recurring publication activation, account-wide quota alerts, India edge metrics and production sign-off.

## Latest verification

Private recovery now covers 17 production/recovery Blob objects (27,112,893 bytes) in an independent encrypted packet. A separate local disk restore verified every path and SHA-256 with the owner's recovery identity. The temporary writer login was retired. All 92 public and 12 Studio screenshot pairs matched.

The separate staging database received a public-action role. SQL privilege checks confirmed it cannot read Studio sessions or enquiries, or edit notices. It can insert a new enquiry. The edge enforces same-origin JSON submissions, a 24 KiB body limit, an isolate-local burst guard and existing database-backed submission quotas. The staging configuration keeps this credential server-side.

The initial Pages release has been superseded for PDF and mobile compatibility. Recheck the final staged revision before migration. Keep the workflow on the infrastructure branch until authorised to register scheduling on the default branch.
