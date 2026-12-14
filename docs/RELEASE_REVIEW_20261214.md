# Kynetra Academic & Careers · 14 December 2026 IST

**Decision — hold the production migration.** The current website is serving visitors on Vercel. The isolated Cloudflare Pages integration passed release verification. This report supersedes the deployment, inventory and recovery status in the earlier dated reports. It preserves those measurements as historical evidence.

## Deployment and scope

| Component | Verified state |
| --- | --- |
| Production main | `4648a0c93255553568539b57f68605ebd5ceb304` on Vercel `dpl_GpNRW6NxBRNyNbN1kugQzvD4eRMt`, READY and serving the apex |
| [Integration PR 22](https://github.com/premangshumal-cyber/kynetra-blogs/pull/22) | Open, draft, mergeable at inspection. No merge, production promotion or change to nameservers, proxy or web routing |
| Integration changes | `aaa2c242c101d465486c51063780443b32f99234` checks status membership across pagination. `2efa652b62240beeefa0cb17bd66e76904439a6c` rechecks an existing upload and bounds transient retries. `4b490c986cec8ebcd64d4a5cbd21e6ce3d07e672` tests Studio saves. `525d41d1477bfa6b1397dc99bcfedb1a9df2ca24` validates receipts and scopes optional Access headers |
| Vercel application preview | `dpl_67X6fnYneQYTTCsBctzSEE5tjP1L` READY at 525d41d. No promotion |
| Pages preview | [5967f457](https://5967f457.kynetra-infra-staging.pages.dev/) · `5967f457-10e0-48bb-a098-483636cfdf0f` uploaded from aaa2c24. [Moving integration alias](https://integration-infra-experience.kynetra-infra-staging.pages.dev/) verified independently |
| Hosted revision | `4fac0b106ab611a4b5b0815ce8d4f73c8e7569b4e34d8255728c80d2b6d36b87` verified again from 525d41d without another upload |

```mermaid
flowchart TD
  D["Cloudflare DNS only"] --> V["Vercel main"]
  V --> R["Current public reader"]
  V --> S["Production Studio"]
  R --> N["Production Neon"]
  S --> N
  S --> B["Private media"]
  T["Staging Neon"] -->|Read only| G["Protected integration workflow"]
  G --> C["Sealed staging release"]
  C --> P["Cloudflare Pages preview"]
  P --> A["Static files"]
  P --> W["Search, mobile API and PDF handler"]
  W --> A
```

## Content and recovery

**Independently verified.** Read both Neon datasets without writing. Compared sorted ID arrays in both directions, grouped by date in Asia/Kolkata. Compared SHA-256 over the public notice rows, including metadata, and over ordered full taxonomy rows, document IDs, verification status, source URL and extracted text. Excluded owner, internal revision and update timestamp from the public payload. Both amendment spellings were checked. No public fixture or extra ID was found. The two changes since the 112/18 snapshot are deadline closures. No staging-to-production copy was made.

| Public group | IDs | Term links | Eligibility metadata | Amendment references | Local PDFs |
| --- | ---: | ---: | ---: | ---: | ---: |
| Open | 110 | 599 | 85 | 0 | 3 |
| Archived | 20 | 150 | 19 | 0 | 0 |
| Upcoming | 0 | 0 | 0 | 0 | 0 |
| Total | 130 | 749 | 104 | 0 | 3 |

96 eligibility forms rendered. Metadata presence alone does not make a checker visible. The public ID digest over the JSON-encoded sorted array is `7a265d22dc4548689f148f2c0ff948e825f2d494251083e26dc32e682eac62d6`. The two hosted checks independently matched the following SHA-256 values over sorted IDs joined by line feeds.

- Open — `1cf3df7ba3fc64bb6aa7c66e4cbfcf0d899d41eb4e32dd38e8df2bf914cf644b`
- Archived — `f56c50a5224f7afb910d943c788229374c05c4f38952e3289f37788ce2bd0e21`

The encrypted post-correction capture restored into a fresh isolated PGlite directory. All 22 tables and 1,236 rows passed row counts and digests, column, sequence, index and constraint checks. The matching public snapshot generated separate staging and production candidates with 842 files and 57 distinct queries each. Local staging revision `90af80b23651b444c028c7ac9bf656c88bdfeae602759276a8042cf899e5db2f` and production revision `93074895096d33bf89efe82f28131e0e677eea945af339c3e8e45700993d10ee` passed their own seals. The local and CI staging digests differ. The CI build was compared to its own hosted bytes. Do not interchange these artifacts or assert reproducible builds across environments.

The prior independent PostgreSQL 17.12 rehearsal and verified replacement media recovery packet cover the previous recovery point. Rechecked both encrypted file checksums. Keep the replacement matching the recovery identity and retain the original separately. Restore only to isolated storage and compare every object by length and hash. Repeat the database capture, independent restore and full comparisons at actual cutover. Refresh the 17-object media backup if its inventory has changed.

## Publishing and safety

- GitHub protects the staging environment on the integration branch. The scoped reader checks database identity and read-only privileges. The Pages publisher verifies snapshot consistency, Kolkata date, deployment history and seal. The repository switch enables this staging workflow only. The two-hour schedule has no default-branch dispatcher in service. The existing editorial process remains untouched.
- [Historical CI](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/49016450454) finished successfully. [Protected preflight](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/49028972842) and [first validated push](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/49029256987) passed. [Upload run](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/49337022414) accepted the deployment but failed during readback. The initial fault was not identified. [Recovery](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/49338235230) and [final protected verification](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/49340594673) each reused it successfully. Each host passed 545 requests with zero retries in each successful run. Checks included detail HTML, mobile JSON, ETags, status membership, redirects, private paths, noindex and media ranges.
- [Application CI](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/49340605808) passed including Firefox and Edge. Local final suite passed 62/62 with zero skips. The protected subset passed 13/13. Negative tests deliberately reject bad noindex, ID sets and changed bytes.
- Signed, same-origin Studio API tests on loopback exercised anonymous rejection, draft isolation, publication with the same ID, title, subject and eligibility edits, deadline expiry while published, withdrawal and republication. Withdrawal removed both slugs, redirects, search, sitemap, mobile details and exclusive PDF paths in the new release. A corrupt build left the prior valid seal in place. The tests invoke builds explicitly. A hosted authenticated edit-to-release cycle with automatic scheduling and historical URL retirement is still required.
- **Fail closed** is confirmed in the staging Pages project, including the Preview view. This controls quota exhaustion. It does not revoke old URLs. The authenticated Zero Trust Free setup offered a zero base fee with a card overage authorisation. No subscription, terms acceptance, payment or extra access was activated. The optional Access reader requires both environment values, one exact preview host, redirects disabled or manual and an anonymous Access login challenge before credential use. It passed isolated tests. No Access credentials were provisioned.
- Keep earlier deployments intact until independent rollback copies are secured. For a withdrawal, inventory all old hostnames, isolate or safely retire affected deployments, verify former URLs deny access and purge affected cache entries. Verify logged-out and service-worker upgrade behaviour. Offline copies cannot be recalled. Do not cache authenticated responses.

## Architecture, website and mail

Cloudflare Pages remains the tested staging platform. 54 of 130 canonical paths match direct asset exclusions. The optional Workers Static Assets configuration covers 130/130 locally with 37 Worker-first rules. It has no live qualification. Keep query-sensitive listings and the homepage on the handler until direct delivery preserves no-JavaScript search, filters and redirects. Each ordinary static search uses the release files without a database binding. The isolated audit returned 200 for all 418 sitemap paths in each build. NTA and National Testing Agency each returned four results, Climate Science and Atmospheric Science each returned ten, and Geography returned 18. All 130 detail, legacy slug and conditional mobile checks passed locally.

The current site and Pages each listed the same 110 open and 20 archived IDs, with zero duplicates, omissions or additions. Home, search, archives, research, sitemap, RSS, robots and sampled notice returned 200. WWW redirected to the apex with 308. Production Studio returned 200 with private cache control and noindex. The preview redirected Studio to the isolated Vercel branch with private no-store. Private test paths returned 404. All India returned 404 on live main and 200 on Pages. All six Pages PDF probes returned 206 and the correct 64 bytes. Current production returned entire files with 200 for each range. Four external references remain unverified from this network, covering EPIL, both NIT Puducherry programmes and IIT ISM Dhanbad. No speculative replacements.

The authenticated Cloudflare export changed from 22 to 21 configurable records. Only the redundant root Titan-only SPF was removed with approval. The combined SPF still authorises Zoho India and Titan. All verification, website, mail and CAA entries were preserved. Google Public DNS returned one SPF, the three Zoho India MX priorities 10/20/50, the zmail DKIM key and a monitoring DMARC policy. No parent DS record was returned. Apex and WWW remain DNS only. No registrar or certificate changes. Zoho console verification and a real inbox round trip are pending.

## Performance and limits

Measurements used current main and the rebuilt production candidate against the same restored dataset on loopback. No public load test was performed.

| Metric | Main | Static candidate |
| --- | ---: | ---: |
| Single client, 25 responses, median / p95 | 37.78 / 190.17 ms | 3.05 / 15.96 ms |
| Lighthouse mobile performance / accessibility | 99 / 100 | 91 / 100 |
| Lighthouse desktop performance / accessibility | 100 / 100 | 100 / 100 |
| Mobile LCP / total blocking time | 1,529.5 / 113 ms | 1,513.25 / 378.88 ms |
| Desktop LCP / total blocking time | 374.02 / 8.5 ms | 377 / 0 ms |
| CLS | 0 | 0 |
| Local homepage transfer | 225,129 bytes | 222,878 bytes |

Candidate loopback passed 925 requests with zero HTTP failures. The 100-client burst comprised 300 requests at 427.8 responses/s with p95 624.32 ms. The single-client median was approximately 12.4 times faster in this test. It does not predict internet performance or capacity for a million readers. The first mobile performance and LCP results missed their targets. Field INP, true cold starts, end-user cache ratios, complete compressed page weight and production error rate remain unmeasured.

Two homepage GETs via the test network recorded TTFB of 7.842 s MISS and 4.968 s HIT on main, and 5.594 s and 5.687 s on the Pages integration alias without a cache status. The respective compressed HTML payloads were 12,826 / 12,825 and 12,361 / 12,356 bytes. These are small samples that include network overhead. Older Pages deployment receipts and the project hostname returned 200 anonymously. Do not treat noindex or a purge as withdrawal.

The staging Pages dashboard showed 994 successful Preview function requests, 0 errors and 1,614 subrequests over its selected 24-hour period at inspection. Its separate project Production view showed 18 successes and zero errors. These are aggregate counts with possible reporting lag. They cannot be mapped directly to individual tests or the unqualified Workers candidate. [Static requests](https://developers.cloudflare.com/pages/functions/pricing/) have no invocation charge when no function runs. [Workers Free](https://developers.cloudflare.com/workers/platform/limits/) limits dynamic requests to 100,000 daily. [Pages Free](https://developers.cloudflare.com/pages/platform/limits/) lists 500 monthly builds, 20,000 files and 25 MiB per file. The local project cap is 380 deployments per UTC month. Twelve checks daily would be up to 372 scheduled checks in a 31-day month, with only changed releases uploaded. Monitor all projects and actual Neon usage before enabling any schedule. No additional expenditure was authorised or incurred through this work.

## Cutover, recovery and maintenance

1. Keep web records, daily editorial publishing and main unchanged. [Vercel Hobby terms](https://vercel.com/legal/terms) limit use to personal or non-commercial purposes. Clear advertising eligibility for all retained services or move them to a verified compliant no-cost architecture. Never assume the presence of campaign code establishes active revenue.
2. Resolve confidential preview access and withdrawal on old hostnames without a charge commitment. Cloudflare [preview protection](https://developers.cloudflare.com/pages/configuration/preview-deployments/) excludes the project root and custom hosts. Verify each separately. The optional [service authentication](https://developers.cloudflare.com/cloudflare-one/access-controls/service-credentials/service-tokens/) bindings remain unset. Do not put keys in a repository or a log.
3. Run the complete isolated authenticated lifecycle, including a new private document and a failed release. Verify merges, scheduled checks and rollback independently. GitHub [scheduled workflows](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) run from the default branch. Qualify a staging-only dispatcher separately before changing main. Do not grant production write access to the staging reader.
4. At actual promotion, back up current public and private data, restore to isolation, reconcile all IDs and metadata again, verify a production-indexable seal and restrict admin paths. Confirm plan limits, telemetry, old deployment denial and rollback authority. The exact future Cloudflare production target remains unapproved. Never point the apex or WWW at the staging project.
5. Immediately before any routing change export a fresh zone and record the specific changed record IDs, values, TTLs and proxy flags. Preserve the existing web origin. In a failure, suspend the new publisher, undo only the routing diff, restore the last approved web version with a current withdrawal list and retest HTTPS, WWW, Studio, notices, mobile, search and PDFs. Leave MX, TXT, CAA and nameservers intact. Do not import an old entire zone or restore staging into production.
6. The Vercel dashboard offered a previous production version in the rollback picker. The selection was cancelled. Neither a Vercel rollback mutation nor a Cloudflare production rollback was exercised. Keep the present production deployment accessible. A rollback to an old build is unsafe if it would disclose withdrawn content.
7. Monitor failed runs, deployment count, token expiry, archive rollover in Kolkata, database drift, official document availability, access denial and cache behaviour. Review field metrics and verify recoverability after every material change.

## Visual and repeat tests

On Chromium, compare main and the candidate with identical content and local assets, animations disabled and requests limited to loopback. Compare light and dark views at 390, 768 and 1280 pixels. The first pass matched 132 of 138 public screenshot hashes. The six 1280-pixel dark cases all matched on a settled repeat. The first Studio comparison matched 11 of 12. The mobile notification list difference of 10 pixels disappeared on repetition. The expanded Studio repeat matched 16 of 18. Notification lists differed by 3 pixels at 1280 dark and 20 pixels at 768 light. No editor or sign-in differences remained. These are small rendering discrepancies and prevent a claim of identical hashes in every capture. No CSS, templates or Studio layout were changed in this work.

A second Lighthouse mobile run returned 98 for main and 100 for the candidate. Accessibility scored 100 on both, CLS was zero and LCP measured 1,513.08 and 1,508.74 ms. Candidate total blocking time fell to 23 ms. Variability and the narrow LCP miss warrant repeat measurement before certifying the targets.

Production database size was 10,240,000 bytes and staging 10,297,344. No current campaign rows were found. Production has four verified documents, of which one is unlinked from current public notices. Staging has three. Only the same three linked PDFs appear in both public sets. The unlinked record was preserved. A final independent read after the tests confirmed unchanged IDs and digests.
