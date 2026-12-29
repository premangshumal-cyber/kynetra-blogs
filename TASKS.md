# Kynetra audit repair tracker — 29 December 2026

Baseline: `main` at `0a35899f2befae4362e5dbc8cf5f3ac3a093b642`, Vercel production READY. Preserve the live site design, publishing data, Studio/Zoho workflow and ₹0 additional cost. A separate brand-theme PR #39 is in progress; do not fold it into this repair branch. Older draft infrastructure and search PRs are evidence, not release candidates to merge wholesale.

## Explore More (feature/explore-more-utilities)
Isolated feature branch. No production writes. Shared navigation, local tools and opt-in paper catalogue. See docs/explore.md for test boundaries and release gates.

- Explore More continuation: corrected image byte-ceiling search; solid background replacement, source density, browser-local reusable presets, local printed-English OCR and destructive image-only PDF redaction implemented. PYQ bounded search/pagination, duplicate-safe schema and metadata backup/draft review implemented and tested in isolation. See docs/explore.md release gates. Keep production and KYNETRA_PYQ unchanged; no Office-conversion fidelity or AI segmentation claim.

- Combined revision 7fc1946 passed standard CI (89 pass, 1 browser-dependent skip covered separately), all four utility browser CI jobs and brand screenshot CI. Independent Node 22/Chromium homepage comparison passed. Main advanced through 5600d45 and 6efec58; preserve PDF evidence, page index and Studio status changes; repeat combined checks before rollout.

- Combined revision e56fab5 passed all three exact CI workflows, 98 tests passed and one browser-dependent case passed separately. Main advanced through e4d713c; user approved production release after latest checks. PYQ storage remains unapproved.

## NET PYQ catalogue

- Subject-wise UGC NET and CSIR NET metadata from official and selected reputable public sources; 4,481 entries, 3,477 public links, 1,004 unavailable. Static link-only directory and filters, no production DB migration or feature flag. Method and limitations in docs/net-pyq-sources.md.

| Audit item | Status | Evidence / next action |
|---|---|---|
| AI ranking refresh | Coverage/assembly merged in PR #44; unattended worker open | Preserve revision-bound scores; design a deterministic offline update and publication gate; do not make up eligibility. |
| PDF search | Open | Reuse the verified preview passage inventory only after matching current source digests/revisions (PR #30, recovery report), not the entire fixture database. |
| Eligibility coverage | Dashboard fix merged in PR #41; editorial review open | Review official sources, highest priority deadlines first; unknown remains unknown. Do not silently approve missing rules. |
| Recovery / score invalidation | Open | Verify isolated PostgreSQL and media restore; preserve revisions, revoke sessions, regenerate score bindings without weakening stale-write protection. |
| Studio restoration | PR #40 live; shared sign-in lock/retry merged in PR #46 | Reuse initial successful session summary, avoid duplicated request; assert one on authenticated reload. Full repeat-submit and delayed dashboard checks remain. |
| Search query cost | Merged in PR #42; live example parity verified | Benchmark grouped term aggregation and compare complete results, including empty tags, exact title, archive, filter and pagination. |
| Malformed PDF reference | Edit preservation merged in PR #41; document comparison open | Compare both official URLs in isolation; never drop a distinct amendment. |
| Search suggestions | Merged in PR #40; live smoke verified | Label example scope all categories and states; native URLs clear incompatible filters; ordinary search preserves current explicit filters. Busy indicator keeps mobile icon intact. |
| Cloudflare proxy | Verified, DNS-only intentionally | Active Free zone, 21 records; both apex A and www DNS-only, matching Vercel guidance to avoid double CDN and WAF interference. No DNS changes. |
| Offline cache | Merged in PR #43 and verified live | Preserve dated warning and withdrawal protections; cache async; test expiry and normal 503. Coordinate with brand-theme PR's service-worker changes. |
| Analytics | PR #45 live; source and current collection state explicit | Label source and reporting day; no silent enablement or collection of raw search text. |
| Vercel Node configuration | Verified complete | Updated only the project nodeVersion to 22.x and read it back. Existing package engine and CI already use Node 22. |
| Live monitoring | PR #40 and #45 live; bounded release-aware checks | Trigger live SEO evidence for affected portal components, CSS, mobile scripts, build paths and service worker. Verify deployed revision and extend mobile smoke test separately. |

## Release gates

- Isolated build, full unit/integration tests and browser regressions; exact Node 22 CI; no unreviewed migrations.
- Reconcile latest main and concurrent PRs, preserve Blue theme baseline, AI search behavior and branded/manual Zoho reply.
- Only deploy verified fixes after CI and release gates. Compare live alias revision and public functionality. No production data mutations in this branch.

## Checkpoint: first and second repair batches

- PR #40 initial head e28fe2f: local build, 61 tests passed, one skipped; GitHub Actions run 52475686708 and Vercel preview succeeded. Theme PR #39 merged as 33c7899; recheck CI on the combined branch.
- PR #41 head 42fe6f3: isolated legacy PDF edit and active/historical eligibility dashboard changes; three targeted tests passed. Full CI and production release pending. Actual legacy URLs remain preserved; no production changes.

- PR #40 combined with theme passed all three CI jobs (run 52476841287), Vercel preview succeeded, then merged at eee41dd. Production deployment still building at this checkpoint.
- PR #41 initial CI passed (52476749901); integrate current main and re-run all gates before merging.

- PR #40 production READY at eee41dd. Live homepage, PhD, archive, AI search, Studio all returned HTTP 200; five scoped example links confirmed.
- PR #41 combined run 52477252302 passed all three jobs, preview passed, merged at 8821737; deployment pending.
- PR #42 grouped query: three targeted tests passed, 30-run paired benchmark twice; restricted p95 inconsistent. Keep draft pending representative isolated PostgreSQL checks and full result parity.
- Offline cache: five isolated worker tests and build passed, including asynchronous save, six-hour expiry, stale withdrawal eviction, errors, privacy and search bypass. Browser tests pending; preserve Red/Blue theme behavior.

- PR #41 production READY at 8821737. Live Studio bundle contains the new labels; archived Delhi merit notice and archive return 200. Official legacy URL and source URL differ only by `#page=1`; the shared network resource returned HTTP 200 PDF. Original DB row preserved.
- Current production published IDs/revisions exactly match all 299 score rows; 123 current and 176 expired; counts unchanged. Read-only geography score comparison with isolated preview matched all 299 integer scores. Recovery ZIP exists in private Library; separate key resides on owner Windows computer, currently unavailable. Full PostgreSQL replay and media verification remain gated on authorized key access.
- Cloudflare DNS-only is intentional: https://vercel.com/docs/security/reverse-proxy and https://vercel.com/kb/guide/vercel-waf-vs-cloudflare-waf. No proxy or mail changes are justified.

- PR #43 brand screenshot regression and all standard browser jobs passed (52478521405 and 52478521325); Vercel preview passed; merged 7ed6563. Live check pending.
- PR #44 initial CI passed (52478594249); integrate latest main and recheck before release.
- Query PR #42 initial real-preview ranking comparison found six ordering/coverage changes out of 918 query/archive combinations due solely to a changed term aggregation order. A follow-up read-only check on all 299 production and preview IDs showed existing aggregation matches term ID ordering exactly; correct the projection and retest before release.

- PR #43 production READY at 7ed6563; live worker HTTP 200 contains six-hour cutoff, async worker lifetime, withdrawal eviction and brand palette support.
- PR #44 combined CI 52479151307 and Vercel preview succeeded; merged ef68712. Live check pending.
- PR #42 corrected term-ID aggregation: all 299 preview projection rows match legacy names and subjects; hosted isolated EXPLAIN current 19.14→1.85 ms, archived 26.78→2.27 ms, nonempty filtered 3.47→0.55 ms. Synthetic medians improved, archive p95 variable. Exact-head CI pending.
- Read-only official-source review for all five eligibility notices due 29 Dec completed and worksheet delivered privately. 27 due tomorrow remain in editorial queue; no eligibility flags or production records modified.

- PR #42 corrected head 456e931 passed all standard CI jobs (52479872360) and Vercel preview; merged 8b7a25b. Live check pending.
- PR #44 production READY at ef68712. Ranking coverage dashboard and manifest assembler available; daily freshness check scheduled, actual unattended preview indexing still separate.
- Verified encrypted recovery ZIP SHA-256 matches prior 28 Dec report and ZIP integrity test succeeded. Full decrypted PostgreSQL replay and historical media availability still require the existing separately held key.
- Preview/public production ID+revision+PDF source-reference digests match for all 299. Preview 276 ready/23 partial, 161 with PDF passages. Live raw source hashes confirmed for two sampled official PDFs; a third returned 403 on cloud fetch and was not forced. No passage publication or production data modification.
- Monitoring release marker, bounded scheduled SEO/mobile probes, analytics source/UTC labels implemented. Six targeted public-theme tests and build passed; direct expanded mobile probe returned HTTP 200 for all six checks via proxy; CI pending.

- PR #42 production READY; five live search example counts matched prior audit exactly (8, 1, 1, 1, 2).
- PR #45 all CI jobs and preview passed, merged 8771b6e; live release.json returned the exact commit with no-store, Studio bundle includes analytics source/UTC explanations. Live SEO and Lighthouse workflow 52481051986 and standard push CI 52481051942 succeeded.
- Shared token/named login lock and retryable dashboard preparation adapted from earlier tested PR #23 onto latest main; build passed, targeted browser regression pending.

- PR #46 exact head CI run 52481406971 passed all three jobs, including rapid token/named login and retry after synthetic 503; merged 3e71cdd. Live verification pending.
- Verified C-DAC admission booklet wrapper is an official PDF despite ASPX query URL; narrowly handled known route for web/mobile PDF links. Local build and three targeted tests passed. Existing worker ingestion deliberately remains separately gated.
- Local CPU worker proof: downloaded existing pinned E5 model and tokenizer, matched all four SHA-256 digests; original encoder produced finite 384-dimensional query/passage vectors, geography topic reproduced existing isolated preview vector exactly. No paid inference, credential use, or production writes.

- PR #46 production READY at 3e71cdd; public release.json confirmed exact commit and Studio returned HTTP 200. PR #47 exact-head CI 52482122278 and preview succeeded, merged 417e61a; Vercel production READY at exact commit.
- Bounded local score refresh CLI implemented. Verified 236 prior topic vectors and actual pinned E5 CPU worker against a private synthetic metadata-only record: candidate 300 IDs, 236 topics, all 299 unchanged notices retain exact integer scores. No test ID published. Official source failures remain fail-closed. Automated candidate workflow and full PDF evidence remain separately gated.

- PR #49 exact head CI 52489783866 and Vercel preview passed; merged c887575, production READY. Daily ranking freshness task now has a bounded local candidate path if the isolated index is stale. Full unattended operational publication remains gated on exact current revisions and PDF evidence.
- PDF exception review: official NTA CUET advisory, Ministry of Parliamentary Affairs extension, and CCI deputation sources returned PDF bytes (HTTP 200, unchanged URL) matching all three existing preview SHA-256 hashes. Pinned resource-limited worker plus local English OCR recovered 1, 1 and 10 pages respectively without extraction errors. Visually verified selected page topics (NTA p1, MPA p1, CCI p5). Kerala PSC 198/2026 and 204/2026 returned 403 on direct fetch; no bypass. No raw OCR text or production data written.
- Added exact revision/source-bound limited official page-topic citation pilot and Studio document status (source-only, extraction pending, selectable text, scanned, failed, superseded). Only curated page summaries for three verified sources are searchable; full text coverage remains incomplete. Tests reject stale revision, modified URL and eligibility intent.

- PR #50 corrected baseline projection test; exact head CI 52492520936 and Vercel preview passed; merged 5600d45, production READY and kynetra.in alias verified. No public PDF body or production content changed.
- Read-only source inventory recheck: all 173 hashed preview IDs/revisions/source URLs/PDF refs exactly match current published production rows. Two bounded official-source hash batches: 24 of 25 exact matching PDF byte digests, one denied. Pinned extractor produced 13 complete selectable-text PDFs (75 pages), 11 scanned/partial. Added server-only hashed exact-phrase/page index for 13 complete sources; 29,927 keys, 414,452 encoded bytes, measured local first lookup ~15 ms. Twelve focused/parity tests and build passed. Remaining full inventory and OCR coverage still open.

- PR #51 exact head CI 52493901333 and Vercel preview passed; merged 6efec58, production READY; kynetra.in alias verified.
- 20 further distinct official-host direct downloads: 16 original PDF hashes matched (total 40/45 in three new batches, plus 5 prior). 13 complete selectable documents added, bringing candidate to 26 documents/215 pages. Six of 11 previously scanned/partial documents recovered complete local OCR; five remain incomplete, no unreviewed OCR published. Builder now asserts permitted public notice kind, exact extraction source digest and selectable method; 16 compressed prefix shards lazily decoded, 60,352 keys, ~10 ms first local lookup. Twelve local tests and build passed; exact CI pending.

- PR #52 exact head CI 52494654466 and preview passed, merged e4d713c, production READY. Two further bounded official-source batches 35/40 exact byte hashes, overall 80 verified across earlier and five new batches. Complete selectable PDF candidate now 50 documents/367 pages, 101,558 phrase keys (~10 ms local first lookup); 12 focused tests and build pass. Full inventory/OCR still partial.
- Owner Windows device online; exact offline recovery key file exists (metadata only, not copied or displayed), encrypted backup ZIP absent from known workspace and Downloads. User given exact private Library download link in chat. Node 24 present, psql/pg_restore unavailable; prepared read-only in-memory authenticated ZIP/GCM and SQLite verifier. PostgreSQL full restore and separate historical media remain explicitly gated.

- PR #53 exact-head CI 52496008164 completed success, Vercel preview passed, merged dbc6f39 and production READY (50 documents).
- Final permitted direct official source pass: 117 of 173 hashed public notice references verified against current bytes, including an identical shared source retained on distinct notice IDs; latter IISER Kolkata sample no longer matches returned bytes and is excluded. 75 complete selectable PDFs/464 pages, 119,991 keys in next candidate; 39 scanned/incomplete, three curated OCR, 15 failed, 35 pending, six personal result/admit excluded. All 173 exact source/revision states recorded for Studio; 13 local tests/build pass. Full scanned/blocked PDF coverage and local backup restore remain unresolved.

- PR #54 exact head CI 52497259847 and Vercel preview passed, merged 79b9be1, production READY. Main push CI 52497663230 and live SEO/mobile Lighthouse 52497663335 succeeded. Parallel Explore More release #48 now on main; reconciled latest dependencies and preserved its changes.
- All 39 verified scanned/incomplete sources were attempted via bounded English confidence-gated OCR: 209 pages total, usable high-confidence segments on 189 pages across 38 documents, 20 unusable pages and no remaining unprocessed pages. Separate lower-ranked, exact-source/revision/page-bound OCR possible-match artifact 34,227 phrase hashes. No raw text or automatic eligibility conclusions. Full verification for blocked or personal PDF sources remains unavailable/excluded.

- Isolated PGlite PostgreSQL-compatible recovery regression passed: restore snapshot returns notice title and term link, revokes Studio session, preserves independently updated enquiry, bumps revision beyond pre-restore value, rejects stale static AI and PDF page bindings, exposes superseded review status. Synthetic fixture only; actual encrypted backup replay and historical media still not verified.
