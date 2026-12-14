# Kynetra release review · 13 December 2026 IST

**Production decision — hold.** The integration release passed local content, browser, regression and recovery checks. The isolated Cloudflare dashboard deployment also passed hosted verification on its immutable URL and separately assigned alias. The original Git branch alias is stale. No application promotion, DNS write, change of registrar, cache purge or paid service was authorised by these results. The existing live deployment and daily content workflow remain in place. This checkpoint supersedes older counts and schedules.

## Service state and source history

| Component | Observed state |
| --- | --- |
| Production | Vercel main at `4648a0c93255553568539b57f68605ebd5ceb304`, `dpl_GpNRW6NxBRNyNbN1kugQzvD4eRMt`. Keep this deployment and domain bindings. |
| Integration | [Draft PR 22](https://github.com/premangshumal-cyber/kynetra-blogs/pull/22) open and mergeable when checked. Base for this work was `67d9f0b8d411ea8147cf6c35b9dcdf5a2c6324b9` with preview `dpl_9AruJ1cqxJg34HttQBtmmPmGi8nZ`. |
| Tested changes | `1d2c9a65e7a8a0902f87411cb309925b6c94c2f1`, [Vercel preview](https://kynetra-blogs-cf7ps0dru-premangshu.vercel.app) `dpl_BdKoneTwHbY9aL3P3pEntGsMMEHM` READY. This preview does not replace Pages acceptance. |
| Checks | [49015916850](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/49015916850), [49016450454](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/49016450454) and [49018496333](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/49018496333) completed successfully, including Firefox, Edge and verification. |
| Earlier Cloudflare release | [57a6551e](https://57a6551e.kynetra-infra-staging.pages.dev/) and [integration alias](https://integration-infra-experience.kynetra-infra-staging.pages.dev/) expose older release `498bd150ef0936499bec2dff93910fa802e54297243a21243ac6ded1023eea8b`. Both homepages and the project root returned 200 with noindex. The old release predates corrected document links. |

## Authenticated Cloudflare verification · 13 December 2026 IST

**Verified zone.** The BIND export (SHA-256 `f8f7fd6b6da51b26b44605d98a7a22edba0c9e9dacb22099530154e11f082074`) exactly matched the 17 reference name, type and target tuples. TTL was 1,800 seconds for all 17. Both A and all five CNAME records have proxying disabled. The three CAA entries, six TXT records and null MX are intact. Null MX deliberately declines inbound email. DNSSEC is disabled, consistent with no public DS or DNSKEY. Full (strict) is selected. The Universal certificate is active and the backup issued for apex and wildcard, with managed expiry 11 March 2027. Both assigned nameservers matched. No DNS, TLS, proxy or registrar settings changed.

**Verified Pages Preview.** No custom domains on the staging project. Its project root still uses the historical infrastructure branch at `c82a5721-f188-4545-bd0e-5ddd9dbdb004`. The dashboard accepted all 842 files of the sealed staging release. Deployment `cc9b30ea-7087-4e95-9d1d-419825a305b1` passed 536 HTTPS checks each on the [immutable host](https://cc9b30ea.kynetra-infra-staging.pages.dev/) and [dashboard alias](https://integration-infra-experience-p3jt.kynetra-infra-staging.pages.dev/). Each returned 269 HTTP 200, three 206, 130 conditional 304, 130 legacy 308 and four expected 404 responses. The verifier compared notice bytes, mobile JSON, staging noindex, sitemap, redirects, private paths, documents and the full seal receipt. Separate probes passed on 37 state and All India routes, search synonyms, corrected KSCSTE links, feed, robots, service worker and three direct PDF ranges per host. All nine fingerprinted assets per host matched their expected bytes with a one-year immutable cache policy. Contact and advertising redirected to trailing slash pages with status 200. Studio redirected to the isolated integration origin.

**Alias issue.** The dashboard accepts dashes but rejects slashes in a preview name. It advertised the expected hostname before deployment, then assigned a suffix because the slash-containing branch already exists. The original integration alias still returns `498bd150…`. Keep the publisher pinned to the exact Git branch. Use protected API deployment to update that branch and repeat acceptance. Do not treat the dashboard alias as proof of automatic propagation.

**Usage and protection.** Before upload the Pages 24-hour metrics showed 2,166 successful preview function requests, 2,820 subrequests and zero errors. The staging project root recorded 871 successful requests, 850 subrequests and zero errors. These are environment totals, not per-route billing or Workers Static Assets qualification. Preview access is public. Settings displayed Fail open. Require fail-closed behaviour where route protection depends on the function, and qualify authenticated access and old release retirement before production. The new endpoints measured first and second homepage TTFB of 4,796 / 90 ms and 4,745 / 39 ms respectively from the test network. No cache status header was available. These samples do not establish cache-hit ratios.

**Staging database fix.** The publisher reader lacked the two columns needed by the content clock query. Granted only SELECT on singleton and version in the staging database. A direct query under the reader role returned version 1 and 130 published records on 13 December IST, with zero writable public-schema tables. Protected environment credentials and an automatic run still need verification.

## Current and proposed routing

```mermaid
flowchart TD
  U[Readers] --> D[Cloudflare DNS]
  D --> V[Current Vercel site and Studio]
  V --> P[(Production Neon)]
  V --> B[Private Blob storage]
  S[(Isolated Neon)] --> G[Read-only release generator]
  G --> Q[Content and seal checks]
  Q -. verified manual preview .-> A[Isolated static assets]
  T[Test readers] --> A
  T --> W[Search and compatibility Worker]
  W --> A
  W -. isolated administration .-> I[Vercel preview]
  I --> S
```

Keep Pages as the existing isolated target. Its generated exclusions cover 54 of 130 canonical notices. The optional Workers configuration has 130 asset-first notices and 37 Worker-first rules. It keeps preview URLs and workers.dev off by default. Actual provider dispatch and invocation counts remain unmeasured. Query-sensitive paths including the homepage remain Worker-first because path matching alone cannot preserve old query forms and no-JavaScript filtering if assets intercept every query. No production Cloudflare project or route has been selected.

## Content and recovery

Fresh reads from production and staging agreed again at 01:21 IST. The comparison covered sorted ID arrays per status, all public row fields except owner, revision and update time, complete linked term rows, eligibility and review JSON, amendments, PDF, official source, verification and extracted text. Repeated database digests matched the captured snapshot. Both locally sealed outputs matched every ID in each set, including the two corrected KSCSTE references. No production reconciliation writes were required.

| Membership | IDs | Links | Eligibility metadata | Complete verified forms | Amendments |
| --- | ---: | ---: | ---: | ---: | ---: |
| Open | 112 | 614 | 87 | 79 | 0 |
| Archived | 18 | 135 | 17 | 17 | 0 |
| Upcoming | 0 | 0 | 0 | 0 | 0 |
| Total | 130 | 749 | 104 | 96 | 0 |

749 links reference 299 terms. Metadata parity does not certify every applicant's eligibility. No synthetic or draft notice in either candidate. Production generation rejected the synthetic fixture in a test. Each release has 842 files, 57 distinct generation queries and three public local PDFs. The seal verifier recomputed both revisions.

| Digest | SHA-256 |
| --- | --- |
| Public ID set as recorded by the release verifier | `7a265d22dc4548689f148f2c0ff948e825f2d494251083e26dc32e682eac62d6` |
| Open IDs, sorted and LF-joined without trailing LF | `1e4e2cfb7c822ee935b9d4ac004f38c7d496ef62030b249932a578138549f285` |
| Archived IDs, same convention | `4d5cd2cc6fb2b6a42a781bf1450d666f64104491c602502b29d2d9d32611c962` |
| Production candidate | `d4673f36d8c088ec7c2df45b5d182a9afded6d82495be70b78f5fa5990c48bce` |
| Staging candidate | `077bde73d16866ae83f2e89918af506e874f0404fead3e04c8960d8d5d87c569` |

**Recovery verified at capture time.** The encrypted logical backup after the PDF corrections restored in isolated PostgreSQL 17.12 and PGlite. All 22 tables and 1,236 rows passed, with row digests and catalogue checks for columns, indexes, constraints and sequences. The retained key did not match the earlier media packet. That packet was preserved. A separate encrypted capture restored all 17 objects, 27,112,893 bytes, with each digest verified. The one-time build trigger was disabled again and both recovery writers were confirmed unable to log in. Keep the historical recovery branch separate from the application.

Keep recovery archives and the identity separately offline. Verify their hashes, restore into a new protected directory using the included logical recovery instructions and scripts/restore-objects.mjs, compare row and object hashes and check references. Never restore staging over production. The logical export omits provider credentials and role grants. Recapture the database at cutover, reconcile subsequent edits and check the media inventory for drift.

## Delivery and lifecycle evidence

- **Local verification** passed 58 of 58 tests, zero skips. Both candidates served 420 sitemap paths without errors in the local harness. The hosted verifier passed 536 requests with a local transport. They covered HTML bytes and noindex, all 130 mobile details and conditional 304 responses, all legacy redirects, private 404s, sitemap, full direct and compatibility PDFs and compatibility byte ranges. These requests did not exercise Cloudflare.
- **Browser checks** passed authenticated isolated Studio draft visibility, publish, PDF upload and extraction, archive, advertisements, contact to inbox, revisions, SEO, reduced motion, mobile layout, offline reading and no-JavaScript navigation. All 36 state and UT sections plus All India returned 200 without JavaScript. NTA and its full form returned four links each. Climate Science and Atmospheric Science returned 11 each. Computer Science returned 12. The public read path used static files without a database connection.
- **Lifecycle** verified local withdrawal from search, sitemap, detail, mobile, legacy links and both document paths, subsequent republication, failure on a corrupted seal and preservation of the original build directory. The service worker now changes its public cache namespace with content and evicts saved slugs and listings after a confirmed 404 or 410. Disconnected copies cannot be recalled remotely. Synthetic edits to eligibility and subjects, deadline rollover, automatic upload, failed deployment recovery and withdrawal across hosted aliases still need a single authenticated end-to-end rehearsal.
- **Visual evidence** compared main and the candidate in light and dark themes at 390, 768 and 1280 pixels. Public first pass matched 131/138, repeat matched 28/30 with both differences at different combinations. Studio matched 15/18 then 17/18, followed by a 6/6 mobile repeat. Every original difference matched on repeat. Screenshot variability remains, so no claim of a perfect single run. No styling or templates changed.
- **Live baseline** both production and 57a6551e yielded exactly 112 open and 18 archived mobile IDs without extras. Homepage, search, archive, research, sample detail, sitemap, feed and robots returned 200. Production Studio was private with noindex and preview paths returned 404. Production All India returned 404, Pages and the rebuilt candidate returned 200. Each production PDF returned the entire file with 200 for a 64-byte range. All six direct and compatibility probes on the older Pages release returned 206 with correct bytes. For external references the KSCSTE replacement returned a PDF at 206. EPIL including its alternate and both NIT Puducherry documents returned 503 on this route, IIT ISM returned 403. Leave source references unchanged pending official verification.

## Automation and security

The revised workflow on integration defines a two-hour schedule at minute 37 UTC, starting 00:07 IST. [GitHub schedules](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows) run on the default branch. Once separately reviewed and present there, a dispatcher with only Actions write and no environment secrets can trigger the integration ref. Both jobs require explicit opt-in. Publishing runs only on integration under the protected staging environment, serialised without cancelling an active job. The publisher checks database name and a read-only repeatable snapshot, content version, Kolkata day, bounded deployment history, seal and both hosted names. The reader has SELECT on ten public-schema relations, zero writable relations there and no schema creation. Validate the actual secret's role before enabling.

**Protected staging update · 13 December IST.** The environment limits deployments to the exact integration branch with zero tags and no administrator bypass. The Cloudflare account variable is bound. The repository switch remains `false`. The staging role has a database-local read-only default. The Neon transaction check returned the expected project, branch, database, dedicated reader, clock version 1, read-only on and zero detected write privileges. Keep the explicit transaction guard because existing pooled sessions can predate a role default. Local PostgreSQL checks passed 60/60. The previous integration commit `2f84125` passed [CI 49022302144](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/49022302144).

**Remaining private bindings and rehearsal.** Bind the isolated database URL and Cloudflare Pages token through protected GitHub settings. Account-level Pages write covers every Pages project in that account. Reassess before adding any production Pages project. Keep the Studio bypass absent unless a new-media test requires it. First set the repository switch to `verify` and push the reviewed `docs/STAGING-VERIFY.md` checkpoint on integration. This runs a sealed build and checks the snapshot, account project, deployment budget and prior receipt without uploading. Check the public ID digest independently. Revert the switch to `false` if validation fails. Only `true` permits a deployment. Do not promote the schedule or production routing until lifecycle, rollback and access checks pass.

Public historical deployments are reachable. Noindex is not access control. Before testing withdrawal, secure previews with [Cloudflare Access](https://developers.cloudflare.com/pages/configuration/preview-deployments/) or restrict and retire affected versions after taking a protected rollback copy. Check immutable, project, moving and Workers URLs for removed detail and media, including query variants, before and after purge. Do not cache private, administrative or authenticated responses. Keep immutable caching for versioned assets only. An older release containing withdrawn material is unsafe to republish.

## Measurements and operating limits

| Test | Main baseline | Candidate |
| --- | ---: | ---: |
| Loopback single-client p50 / p95 over 25 requests, ms | 15.71 / 78.44 | 1.37 / 6.96 |
| Lighthouse performance / accessibility, mobile and desktop | 100 / 100 | 100 / 100 |
| Simulated mobile LCP, ms | 1,509.70 | 1,508.61 |
| Simulated desktop LCP, ms | 364.28 | 362.92 |
| CLS / total blocking time | 0 / 0 ms | 0 / 0 ms |
| Local Lighthouse transfer, bytes | 225,173 | 222,922 |
| Estimated Brotli payload, nine loaded resources, bytes | 73,714 | 72,969 |

Isolated candidate workloads totalled 925 requests with no failures. The 100-client, 300-request burst measured p95 174.08 ms and 798.7 requests/second. These are loopback response times. The local Lighthouse server did not compress content. Brotli estimates compress each response at quality 5 if smaller and exclude headers. Mobile LCP narrowly missed the 1.5 s target. Neither 100× nor million-reader capacity was demonstrated.

One remote homepage pair through the test network recorded 5.909 s Vercel MISS and 3.998 s HIT, with 12,879 and 12,878 compressed HTML bytes. The older Pages alias returned 4.472 and 3.805 s. These TTFB samples include the test network and cannot establish true cold starts or a cache-hit ratio. Field INP, production error rate, edge consumption and post-migration performance are outstanding. Database sizes at observation were 10,240,000 and 10,297,344 bytes for production and staging respectively. Metered compute and transfer totals remain unverified.

No plan upgrades or purchases. [Workers static assets](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) have free unlimited asset requests. [Workers Free](https://developers.cloudflare.com/workers/platform/limits/) allows 100,000 dynamic requests per day. [Pages Free](https://developers.cloudflare.com/pages/platform/limits/) lists 500 builds per month, 20,000 files and 25 MiB per file. Twelve scheduled opportunities daily mean at most 372 in a 31-day month before retries and manual activity. The publisher stops at 380 monthly project deployments. This local cap does not measure account-wide usage or guarantee any quota. Check actual invoices and account telemetry. No active campaigns were observed. [Vercel terms](https://vercel.com/legal/terms) restrict Hobby to personal, non-commercial use. Verify the actual plan and eligibility for every retained service before commercial use or promotion. Do not activate paid services.

## DNS, rollback and release sequence

1. **Preserve DNS.** The reference inventory has two A, five CNAME, three CAA, six TXT and one null MX. Public DNS returned both Cloudflare nameservers, both Vercel addresses, the expected aliases, verification TXT values and null MX. Observed record TTLs were 1,800 seconds. No DS or DNSKEY answer was seen. Public CAA returned 11 values including a parameterised Google issuer. Public answers cannot establish the current configurable record count, exact CAA configuration, proxy flags, DNSSEC control or SSL mode. The authenticated comparison above resolved these questions. Refresh the export immediately before any routing change. Do not repeat cleanup or registrar migration.
2. **Qualify and protect staging.** Recheck certificate state and domain ownership at cutover, then verify provider grants and rollback controls. The Vercel rollback-specific request returned 403. Record a protected prior Cloudflare version, current deployment IDs, routes, bindings and cache configuration. Require working rollback permissions and a rehearsal before changing any traffic.
3. **Deploy to isolation first.** Rebuild on the exact reviewed commit. Test immutable and moving names with the hosted verifier, then perform authenticated lifecycle, withdrawal, browser, private-route and actual invocation checks. Keep all staging responses non-indexable. Check the latest ID arrays, metadata digests, time boundaries, encrypted recovery point and indexability again before promotion.
4. **Promotion remains blocked.** Record the verified target, route precedence, exact pre-change and proposed DNS values, proxy flags and TTLs in the change record. Keep apex and WWW DNS-only until qualified. Preserve mail and verification records. Never serve the release directory as an unrestricted file tree. Internal data depends on the routing layer. Avoid any cache-everything rule.
5. **If a post-change gate fails**, stop the new publisher, disable only the new route, restore the captured DNS values and flags for changed web records and reassign the verified Vercel deployment if displaced. Keep nameservers, mail and unrelated verification records untouched. Purge changed public paths, check HTTPS, WWW 308, Studio, search, current public IDs, archive membership, PDF and mobile data. Preserve intervening editorial writes. Use an isolated data restore only for a separately confirmed data-loss incident.
6. **Maintenance** after each publish compare both aliases, revision, open and archived IDs and newly withdrawn documents. Review failures, budgets and scheduled runs daily. Rehearse recovery after schema or storage changes and repeat live measurements after promotion.

## Response header follow-up

The first hosted audit found no explicit cache policy on the Studio redirect and no noindex header on mobile JSON. The follow-up adds private, no-store to the redirect, sets robots directives on both and tests both direct and legacy PDF ranges. The updated staging seal is `862a64149c6cd179884d98b6619d39410c2cba68ff8993a179c5b5eefd6a770f`. The updated production candidate seal is `4ef060b85bde99bc54588c37d9adcf1822513967888becea7d4f44e26d1265df`. Only the edge bundle, offline namespace and release receipt changed in staging. All 58 tests, 539 local acceptance requests and both 420-path sitemap checks passed. Requalify the exact branch and both hosted URLs before promotion.
