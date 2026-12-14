# Kynetra infrastructure upgrade

> **[14 December 2026 review](docs/RELEASE_REVIEW_20261214.md)** · Publishing to isolated Pages and complete hosted ID verification passed. Production promotion, historical deployment withdrawal and scheduled lifecycle qualification remain open.

## Release status · 11 December 2026

[Cloudflare staging deployment](https://c82a5721.kynetra-infra-staging.pages.dev) · [source commit](https://github.com/premangshumal-cyber/kynetra-blogs/commit/9dd9555b99dc836bc3b2df5965b850e2ed069dda)

Cloudflare reported a successful deployment of commit `9dd9555`. Its hosted release record matched local revision `0ed0339edb199bed2b1ce287a0ad19e0b61682cb06c13b25c91555a0adf626b3`. The branch continues from the preceding infrastructure work at `664a28d`. Production traffic still enters Vercel. The audited apex alias pointed to `dpl_AgbDSbFBKNJYeTu4BSZCfJ3yErJg`.

| Workstream | Implemented and verified | Outstanding evidence or action |
|---|---|---|
| Access and cost | Verified write access to the development branch, deployment to the isolated Pages project, protected Vercel preview access and Neon administration. Used existing accounts and free plans. Verified an enabled Cloudflare email alert for more than 50 million Workers requests in seven days. | Remaining provider quota alerts and a monthly cost statement covering all providers. Commercial eligibility for an ad-supported Vercel Hobby backend. |
| Recovery | Restored an independent encrypted export into both PGlite and a fresh native PostgreSQL 17.12 cluster. Both verified 22 tables and 1,158 rows. Verified row digests, 85 columns, 36 indexes, 40 constraints and four sequences. Restored all 17 private objects (27,112,893 bytes) with the owner's recovery key. Restored the encrypted provider and DNS inventory and checked its four files. | Reconcile a fresh recovery point at cutover. Registrar account settings, provider secrets and a full authoritative DNS export require separate handling. |
| Static site, search and archives | 774 release files with 106 notices. Search, multi-subject filtering, listings, archived notices, detail pages and mobile projections use public assets. Repeated SQL was coalesced and detail reads were batched. Build queries fell from 154 to 49. | Normal static HTML reflects the last successful publication. Its deadline transition depends on recurring regeneration. |
| CDN and PDFs | Hosted homepage, search, archive, feed, sitemap and mobile list returned 200. Mobile ETag revalidation returned 304. Three public PDFs passed SHA-256 and exact 64-byte HTTP 206 tests at both the legacy and content-addressed URLs. Verified HTML shared-cache headers and year-long immutable caching on a fingerprinted stylesheet. | Representative cold/warm edge hit rate, compression by client and India-origin field measurements. |
| Studio and public forms | Pages redirects Studio to the protected Vercel branch preview. Authenticated Vercel transport reached its sign-in page. The Vercel seed log verified three public document references. A synthetic hosted enquiry returned 201 and matched exactly one row in isolated Neon. | A signed-in hosted edit through unattended deployment, followed by a hosted withdrawal. |
| Publishing and failure handling | Staging-only pipeline has locking, batched regeneration, content-addressed upload, monthly budget reserve, checksum validation and deployment readback. On an isolated database copy a title correction and archive reached the release. Withdrawal removed the notice from search, detail projection and sitemap. A checksum failure left the previous successful revision intact. | Configure the protected Actions environment and register its schedule on the default branch. The current GitHub connection can update source but does not expose secret administration. The CLI has no authenticated GitHub session. Scheduled checks run every two hours once activated. Administrator notification and the maximum publishing delay still require live acceptance. |
| Safety and database | 50 automated tests passed with PostgreSQL 17.12, zero failures and zero skips. Verified private-route responses, restricted form privileges, rate and body controls. Read-only query analysis on isolated data found no justified new index for the measured query. | Monitor the deployed workload before changing production index or quota settings. |
| Visual and functional parity | 92 public and 12 Studio screenshot pairs matched. The final asset-versioning build matched all 92 public pairs. All 622 HTML artifacts matched the prior release after normalizing the six fingerprinted asset URLs. All 115 public JSON projections were byte-identical. | Browser rehearsals passed PDF upload/extraction, publication, archive, ads, contact, revisions and SEO. Live ad scheduling, a complete authenticated staging publishing cycle, redirects on the production domain and post-cutover verification. |
| Performance | Local static reads improved in three paired runs. Final 100-client spike served 300 requests without an HTTP failure. The candidate also served 240 requests over 60 seconds with only static assets available. Lighthouse scored 98 mobile and 85 desktop in the final trial. | Desktop target is 95. Field INP, sub-200 ms cached TTFB, a 99% hit rate and million-visitor capacity are unproven. |
| Migration | Recorded the Vercel rollback destination, current delegation and observed DNS records. Pages staging carries no production domain. Load was exercised only in isolation. | Obtain complete registrar export, verify email records and provider terms, reconcile content, then request explicit approval for the exact production DNS diff and final migration. Destructive database operations also require explicit approval. |

The final hosted crawl returned HTTP 200 for all 106 notification URLs and for the repaired nationwide listing. The hosted sitemap matched the generated XML byte-for-byte. [Machine-readable verification results](docs/infra-staging-acceptance.json)

## Reports

| Area | Reports |
|---|---|
| Implementation | [Architecture](ARCHITECTURE.md), [decisions](DECISIONS.md), [changelog](CHANGELOG.md) |
| Measurement | [Performance](PERFORMANCE_REPORT.md), [scalability](SCALABILITY_REPORT.md), [controlled load](LOAD_TEST_RESULTS.md), [visual regression](VISUAL_REGRESSION_REPORT.md) |
| Operations | [Free-tier limits](FREE_TIER_LIMITS.md), [database optimisation](DATABASE_OPTIMISATION.md), [security](SECURITY_REPORT.md), [deployment and rollback](DEPLOYMENT_GUIDE.md), [disaster recovery](DISASTER_RECOVERY.md) |

## Checkpoint history

- `bec0ce2` added the static generator and search. The first Pages release exposed missing Studio routing, missing mobile compatibility and whole-file responses to PDF range requests.
- `8c1bc01` recorded independent logical restoration, public parity and the first 12 reports. It added staging publication, mobile projections and byte-range support.
- `c108cba` connected isolated public form writes and verified independent private-object restoration. A hosted crawl of all 106 notice URLs succeeded.
- `3cc8b12` preserved PDF range handling when the asset stream omitted its size and restricted new staging media reads to the staging system. Six hosted full-file and range checks passed.
- `8947e22` removed per-notice detail SQL during generation, shipped six SHA-256-named public assets, and bounded shared HTML cache lifetimes.
- `9dd9555` restored a missing nationwide facet reached from two notices. Every new release checks generated local HTML and media links before publication. The 622 existing HTML files, 115 public JSON projections, PDFs and fingerprinted assets are byte-identical to the tested predecessor.

## 12 December 2026 — production readiness audit

Current audit: production READY on 4648a0c; PR #22 integration candidate, latest operational code 15a3f0d. Prior integrated run 48850788102: 51/51 tests, browsers, static release and withdrawal fixture. Fresh DNS audit run 48852948329: eight mixed authoritative nameservers, Cloudflare REFUSED, Google vs Zoho MX conflict, Vercel wildcard confirmed. Production All India route 404 (preview 200), PDF Range returned 200 instead of 206; other sampled live routes OK. Staging/production content delta identified. Staging publisher now fails closed without explicit opt-in. Cloudflare/registrar admin access, full DNS exports, intended email service, fresh recovery point, hosted integrated Cloudflare acceptance, production cache/performance, provider quotas and production deployment remain open. See docs/PRODUCTION_READINESS.md.

[DNS audit evidence](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/48852948329) · [Integration PR #22](https://github.com/premangshumal-cyber/kynetra-blogs/pull/22)

## Reconciled release, 12 December 2026 IST

Reconciled the 24 missing notices into isolated staging. All 130 public IDs, 115 open and 15 archived, matched production and the hosted API. Latest CI passed 53/53. The hosted Studio lifecycle and fresh recovery drills passed. Production promotion remains on hold for the unattended publisher, withdrawal on old releases, routing quota, visual exceptions, production SEO and commercial-use checks.

[Release verification and outstanding gates](docs/PRODUCTION_READINESS.md)

## 13 December 2026 — independent checkpoint

130 IDs, 112 open, 18 archived and 749 taxonomy links verified across production Neon, staging Neon, static candidate and existing hosted Pages. Both downloaded ZIPs match recorded SHA-256. Added artifact seal, moving Pages alias verification and public inventory audit. CI passed 56/56 at 43f680a. Production application cutover remains HOLD; see [readiness report](docs/PRODUCTION_READINESS.md) for exact evidence and remaining gates.

## 13 December 2026 — additional recovery and publishing checkpoint

Fresh 17-object encrypted media capture restored and verified, temporary recovery role disabled. Corrected two broken official PDFs in both databases, 130 public IDs and 749 links unchanged. Latest sealed staging generation: 842 files, 57 queries. Publisher now checks isolated snapshot identity, version/date and full deployment history; optional asset-first candidate prepared for qualification. See [production readiness report](docs/PRODUCTION_READINESS.md). Cloudflare admin access, latest hosted release, four external links, unattended publishing, old-preview access protection and rollback permission remain outstanding. Production application cutover HOLD.


## 13 December 2026 IST · post-correction verification

Local recovery, sealed regeneration, offline invalidation and 58 tests passed. Protected publishing, hosted lifecycle, rollback permissions and live promotion remain open. See the [release review](docs/RELEASE_REVIEW_20261213.md).

### Authenticated staging update

The fresh 17-record DNS export matches the reference. Pages preview cc9b30ea passed 536 checks on each of two hosts. Cloudflare assigned a separate dashboard alias. The Git branch alias still serves the older build. The staging reader now has the two missing clock-column reads. Production remains on hold.

### Protected publisher checkpoint · 13 December 2026 IST

Pages preview `b275f61a` passed 539 checks each on its immutable hostname and dashboard alias. The Git branch alias still needs deployment. GitHub now permits only the integration branch in the staging environment. Administrator bypass is disabled. The account variable is set and publishing remains off pending credential binding and a read-only rehearsal. All 60 local tests passed. Production stays on hold.
