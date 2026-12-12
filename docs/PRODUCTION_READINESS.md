# Kynetra — final production readiness checkpoint, 12 December 2026 IST

**Verdict: HOLD production and DNS cutover.** Existing production remains live on the last verified deployment; this is not a completed migration. The owner authorised production deployment subject to safe release checks. Several gates remain objectively unmet.

| Requirement | Evidence and current status |
|---|---|
| 1. Task tracker | TASKS.md plus the twelve infrastructure reports updated with this audit. |
| 2. Latest application/ops commit | 15a3f0d37650dd6104d392a6cb943a507dbfd4ce (documentation checkpoint follows it). |
| 3. Branch/merge | main 4648a0c; integration/infra-experience includes original infrastructure and main; draft PR #22; no production merge. |
| 4. Modified files | scripts/production-dns-audit.mjs, .github/workflows/production-dns-audit.yml, scripts/publish-staging.mjs, scripts/pages-upload.mjs, lib/staging-target.js, tests/staging-target.test.js, .github/workflows/static-staging.yml, TASKS.md, INTEGRATION-STATUS.md, 12 reports and this checkpoint. See PR diff for full integrated changes. |
| 5. Current production ID | dpl_GpNRW6NxBRNyNbN1kugQzvD4eRMt; READY, rollback candidate. |
| 6. Current production deployment URL | https://kynetra-blogs-foo6vqw45-premangshu.vercel.app |
| 7. Domain assignments | kynetra.in, www.kynetra.in (308), kynetra-blogs.vercel.app; verified by Vercel. Other 17 Vercel projects inspected: no additional kynetra.in attached domains. |
| 8. Cloudflare status | Last owner-reported pending, current API unavailable. Direct queries to maya and garret Cloudflare servers return REFUSED. |
| 9. Actual parent NS | dns1–dns4.bigrock.in; ns1/ns2.vercel-dns.com; maya/garret.ns.cloudflare.com, TTL 900, confirmed by multiple .in registry servers. Mixed inconsistent delegation; final intended NS not verified. |
| 10. DNS inventory | Vercel API returned 8 records, including wildcard. BigRock direct probes show apex A, Google MX, 5 TXT records, WWW CNAME; full export missing. Cloudflare count 200 is owner-reported, not currently queried. No records removed. |
| 11. 200-record problem | Vercel wildcard ALIAS confirmed by API and random subdomain queries; BigRock returns NXDOMAIN for same probe. Strong evidence for scan expansion; exact deduplication impossible without both zone exports. |
| 12. CDN | Existing staging implementation reviewed, not activated on production. Pages Worker still handles ordinary HTML, so free daily quota is a release blocker. |
| 13. Cache evidence | Single production audit: homepage/search/research/archive/feed/sitemap Vercel MISS; robots.txt HIT; Studio private/no-cache; PDF private/no-store. Cloudflare production HIT rate not measured. |
| 14. SSL/TLS | Public HTTPS GET and WWW redirect succeeded, HSTS observed. Cloudflare Full(strict), certificates, and renewal not verified. No proxy changes. |
| 15. Neon | Both PostgreSQL 17.12, 22 public tables, 36 indexes, 106 matching published IDs. Production 40 constraints; 103 publish timestamps and 11 eligibility-review metadata differ in staging. 4 verified documents production, 3 staging. One local PDF reference unverified in both. No production writes. |
| 16. Backups | Historical 22 tables/1,158 rows and 17 objects/27,112,893 bytes restored per repository evidence. Fresh encrypted capture and access to actual private archive/key unavailable. |
| 17. Functional tests | Prior integrated CI 51/51, Chromium/Edge/Firefox, static fixture PDF ranges, search, private draft and withdrawal. New staging target test added. Live homepage, categories, search, archive, Studio shell, contact, sitemap, robots, RSS returned 200; All India 404 in production, 200 in prior integrated preview. Known PDF returned HTTP 200 to Range request rather than 206. Hosted authenticated writes not exercised. |
| 18. Visual results | Historical 92 public/12 Studio screenshot pairs; fresh full visual parity against current main still open. |
| 19. Performance | Prior local generation 154→49 distinct queries, 98 mobile/85 desktop Lighthouse. Production runner single header-arrival samples: home 478 ms, search 424 ms, research 454 ms, PDF 1413 ms. No paired post-release or field measurement. |
| 20. Costs | No new paid plan or spend limit changes. Provider-wide invoices/quotas not verified. Free Workers daily 100,000 limit and Vercel Hobby commercial restriction require resolution. |
| 21. Rollback | Preserve exact live Vercel deployment and main; use verified Vercel rollback if future approved release fails, then reconcile Git. Preserve existing zone exports, cache rules, media, database and previous Pages release. Current mixed delegation is not a healthy rollback configuration; capture a separately reconciled known-good provider configuration before changing registrar settings. |
| 22. Blockers | Missing Cloudflare and BigRock administrative access/exports and intended email route; DNS split-brain, stale staging dataset, unverified PDF reference, fresh backup, hosted integrated Pages deployment, protected publication bindings, production routing/quotas, commercial terms, visual/cache/SSL/post-cutover testing. No branch-protection admin action available. |
| 23. Readiness | NOT ready for DNS or full production cutover. Continue with exact exports and validated release; do not remove records, switch nameservers or merge prematurely. |

## DNS reconciliation evidence

BigRock serves Google MX (priority 1 smtp.google.com); Vercel serves Zoho MX (priority 10 mx.zoho.in and mx2.zoho.in). They are not equivalent. Do not combine competing MX services without the owner's intended configuration. Vercel DNS API returned two MX, one TXT, apex system ALIAS, wildcard system ALIAS and three CAA. Vercel's current project recommendations are apex A 216.198.79.1 and 64.29.17.1; WWW CNAME e0a0aa2720c18bfd.vercel-dns-017.com. Existing direct BigRock WWW target differs but works. These are observed/recommended, not an approved record diff.

Required owner inputs: full BigRock zone export, full Cloudflare pending zone export, exact Cloudflare assigned NS pair, intended inbound mail service(s), and confirmation of registrar DNSSEC/DS. Preserve every explicit override, MX, SPF, DKIM, DMARC, SRV, CAA and verification record. DNS-only first; activate only a single reconciled authoritative zone; never add more nameservers alongside incompatible zones. No DNS change made by this audit.

## Evidence

- [Authoritative DNS audit](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/48852948329)
- [Initial production DNS/HTTP audit](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/48852720389)
- [Prior integrated CI](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/48850788102)
- [New staging guard CI](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/48853571995)
- [Integration PR #22](https://github.com/premangshumal-cyber/kynetra-blogs/pull/22)
- [Production deployment](https://vercel.com/premangshu/kynetra-blogs/GpNRW6NxBRNyNbN1kugQzvD4eRMt)
- [Historical hosted staging evidence](infra-staging-acceptance.json)
- [Cloudflare routing](https://developers.cloudflare.com/pages/functions/routing/) and [pricing](https://developers.cloudflare.com/pages/functions/pricing/).


## Superseding checkpoint — 12 December 2026 IST, after DNS activation

**DNS preparation complete; application traffic cutover remains HOLD.** Earlier mixed-delegation and pending-certificate observations above are historical, not current. Owner screenshots establish Cloudflare active, Universal SSL active and backup issued (expiry 12 March 2027), Full (strict) configured, and registrar changes saved. Other agent reports 17 configurable DNS records after 193 deletions and 10 additions; authenticated final export/API inventory has not been independently obtained in this session.

- Read-only [authoritative audit run 48863407249](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/48863407249) completed successfully. Two .in registry servers independently delegate only kolton and sonia; neither returned a DS record. Both Cloudflare servers returned the same SOA serial, both expected apex addresses, priority-0 null MX, five apex TXT records, Titan DKIM TXT, and the five expected CNAME targets. TXT values are redacted in audit; presence is verified, not exact value equality or dashboard count. Additional public CAA values are consistent with Cloudflare's automatic Universal SSL CAA records (https://developers.cloudflare.com/ssl/edge-certificates/caa-records/); do not remove them based on public count alone.
- Production HTTPS remains on Vercel, READY deployment dpl_GpNRW6NxBRNyNbN1kugQzvD4eRMt, main 4648a0c. Home, NTA query, research, archive, Studio shell, sitemap, robots and RSS returned 200; WWW returned 308. Nationwide listing still 404; legacy PDF range still 200 rather than 206. No production routing or database writes performed in this checkpoint.
- Corrected staging publisher's stale media origin: approved branch-to-preview mapping prevents a production or arbitrary destination. Commits 31941e7, 1cf076c, 3223a24; matching preview alias independently resolved to the integration deployment. CI run 48863326994: 53 tests passed, 0 failed/skipped, Firefox/Edge compatibility passed. Latest audit source de595ef also passed all CI jobs in run 48863416660. Latest verified preview dpl_4aFfv3Bksou6MqhrUbgZkYRVnRQS (kynetra-blogs-ifg2ska4n-premangshu.vercel.app) returned 200 for home, NTA search, nationwide listing and Studio shell. Authenticated Studio write cycle not performed.
- Neon read-only recheck: both PostgreSQL 17.12, 22 tables, 36 indexes. Production 106 published + 5 deleted opportunities; staging 106 published, no deleted. Never replace production with staging. Fresh encrypted database plus private media recovery point still required.
- Staging publishing run 48863320643 was skipped by the intentional explicit opt-in guard. No current Cloudflare administrative connection or authenticated GitHub environment-secret management available. Do not bypass protections or assume historic Pages deployment is the integrated candidate.
- Remaining release gates: latest hosted isolated Pages acceptance, real Studio publish/withdraw/recovery rehearsal, fresh encrypted DB/media recovery point, static-vs-Functions routing and budget design, production SEO/noindex separation, verified quota and commercial-use constraints, current visual and performance measurements, exact reversible application cutover plan. Cloudflare's free plan currently permits 100,000 combined Workers/Pages Functions requests/day; static assets are free and unlimited (https://developers.cloudflare.com/pages/functions/pricing/). The current wildcard Worker routing still invokes code on ordinary HTML requests. Vercel Hobby is personal non-commercial only (https://vercel.com/docs/plans/hobby); do not introduce monetisation without a compliant plan. No paid upgrade made.
- Keep apex/WWW DNS-only while production is served directly by Vercel; don't activate a reverse proxy or attach the apex to Pages before release gates pass. DNS migration is not a completed static/CDN deployment.
