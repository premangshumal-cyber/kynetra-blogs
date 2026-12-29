# AI Search release checklist · 15 December 2026

| Work | State | Evidence or next action |
| --- | --- | --- |
| Reconcile main | Verified | 313989b incorporated in 00c5b96. Recheck before any release. |
| Shared retrieval | Verified | Isolated 267-notice snapshot, original 262 labels and 54 scenarios. Exact-title regression corrected and rerun across open and archived views. |
| Controlled worker | Verified | Native PostgreSQL 17 and E5 batch test, lock, idle, edit and recovery. |
| Direct hosted runner | Blocked | Prove a private direct database connection on a permitted zero-cost host. No schedule enabled. |
| PDF recovery | In progress | 146 complete, three sparse, eight inaccessible or oversized. See INDEXING_STATUS.md. |
| Hosted Studio | In progress | Authenticated Studio binary upload, replacement, retry, archive and withdrawal passed with controlled transfer. Direct unattended indexing remains open. |
| Language and eligibility | Implemented | Controlled multilingual and pathway fixtures pass. Independent real-world adjudication pending. |
| Responsive behaviour | Verified | Chromium 20 widths, matching results, PhD defaults, failure and no-JS navigation. |
| Footer resize regression | Verified at b54ddf8 | All three GitHub jobs passed. Recheck each successor SHA. |
| Security and privacy | In progress | Local guards and isolation checks passed. Check distributed limits and current editorial privacy provisions. |
| Infrastructure integration | Pending | Recheck dynamic search, caches and Studio work if integrating PR 22, 23 or 25. |
| Monetisation and budgets | Blocked | Commercial use is not cleared. Keep advertising off. |
| Production backup and restoration | Partial | Application restore passed in isolation. Recheck private objects, configuration and recovery controls before cutover. |
| Production release | Blocked | Keep the draft open and discovery off in production until all gates pass. |
| Live smoke tests | Pending | Follow verified release only. |

## One-notice worker verification

Set DISCOVERY_NOTICE_ID to one queued public UUID for a targeted run. This skips global topic creation and metrics pruning. Set DISCOVERY_MEDIA_DIR to an absolute directory containing the verified, hash-named PDF copies from the same isolated deployment. Missing or invalid staged uploads fail without a production fallback. The ordinary external source restrictions still apply. Run the existing CLI twice and confirm that the second run has no work. Leave both variables unset for a normal batch.

## Queue and recovery verification

- First imports now use the same weekly PDF refresh as successful worker runs. Apply the additive discovery function update to the isolated index before testing. Review early refreshes separately. Existing jobs are preserved.
- A same-revision PDF retry preserves earlier page evidence if the source is unavailable. A new revision cannot borrow the previous revision's PDF passages. OCR treats a complete white raster with no selectable text as a blank page. Scans with marks remain flagged.
- Run scripts/discovery/check.mjs after installing the locked worker dependencies. It covers scheduling, failed refresh, invalidation, scope and restore manifest checks.
- An optional protected preview rehearsal requires an exact Git SHA, direct isolated Neon host, isolated database name ending in _search and restored manifest digest in a branch-only KYNETRA_SEARCH_DRILL setting, separated by colons. Leave this unset during ordinary builds. The build must verify the TLS target, checksums of the model files and preview upload, a failed attempt, retry, idle run, stale lease, identical links and rollback. Compare the separate media match flag. Clear the setting after the drill. This does not install a production scheduler.

## 16 December 2026 IST · current review

This section supersedes older rollout estimates above. Production remains on field search.

- Verified branch and production public IDs, revisions and normalized mappings. Preview has current passages for all 267 notices, including 261 ready and six partial. Leave the 21 unlinked passages intact pending attribution.
- Confirmed separate key custody and an isolated restore checkpoint. Recheck database and media drift before an authorized rollout.
- Checked team-wide Hobby usage, Neon Free counters and the absence of a paid model dependency. Keep the existing daily reservation and review observed costs and Neon activity before expanding batches.
- Fixed hosted retention on idle days and when capped. Prioritize literal topic titles over broad subject tags. Studio now shows due refreshes and elapsed budget separately from provider allowances.
- Regression checks cover the UTC retention boundary, wrong target, disabled and capped states, title ordering, due jobs and keyword fallback. Recheck CI and the protected preview at the new head.
- Pending release review, approved migration and environment changes, controlled backfill, coverage assessment, reader activation and post-release checks. Production stays unchanged until separate authorization.

### 16 December · isolated Supabase comparison only

- Completed a private Singapore sandbox on the Free plan against the public Neon search preview. Both are separate from publishing. Search snapshot settings are constrained off.
- The reviewed snapshot covered 267 notices, 1,540 links, 236 topics, 3,167 linked vectors and 3,186 parts. Six documents still have incomplete page evidence. No unlinked vectors or Studio data were imported.
- Checked 18 cases using hosted SQL and local ranking replay. Run bash scripts/discovery/supabase-test/check.sh for a disposable two-database fixture. Its requirements are Node 22, installed root dependencies, PostgreSQL 17 with pgvector, Bash and shuf. No hosted credentials required.
- Pending a separate decision on an automated revision-aware sync, restricted reader, actual application latency, transfer under load, source availability and release approval. This experiment does not wire or authorize a deployment.

### Protected preview connection · 16 December 2026 IST

- Implemented an opt-in Supabase scorer, separate authenticated sync, digest and revision checks, compact responses on warm instances and field fallback. The offline-only notes above are historical.
- Native dual-database checks passed for restricted roles, wrong credentials, repair, supersession, scheduled visibility and withdrawal cleanup. Keep production unchanged.
- Verify provider selection, fallback and publishing lifecycle on the exact protected deployment, review hosted quotas and assess baseline Neon activity. A separate reviewed production configuration and owner approval remain mandatory.

### 16 December · reader traffic and release gate

- Verified protected deployment 56f3110. Supabase scored search, the remote reader could be disabled and restored, and a single approved text fixture synchronized publication, replacement and withdrawal. Confirmed logout and removal of the test user, session, job, notice and marked passages. That authorization is spent.
- Reduced portal round trips and data returned, added a validated two-entry directory cache and moved static and malformed route handling before database activation. Corrected the single-notice label. Local Node 22 passed 75 tests with no skips, the worker and two-database checks, and Chromium discovery, notification and workflow suites. The seven-page synthetic comparison produced identical HTML and reduced statement count from 32 to 20.
- Check Actions and the protected preview again on the new SHA. These optimizations do not demonstrate lower billed active time. Measure sustained activity and remaining Supabase egress before proposing a production integration. Production settings and publishing remain unchanged. Six PDFs are partial after three attempts. Do not bypass limits or reuse a fixture approval.


## 28 December 2026 · Supabase continuation

See [release review](RELEASE-20261228.md) for evidence, limits and detailed next steps.

| ID | Status | Evidence and next action |
| --- | --- | --- |
| S1 | Completed and verified | Resumed Free preview. Eight RLS tables, 267 public notices. Preserve with encrypted export. |
| S2 | Completed and verified | Read-only production and preview ID comparisons in report §3. Repeat at cutover. |
| S3 | Implemented but not verified | ddd72f3, lib/discovery/background.js and tests/background.test.js. Vercel passed. Check session routing on isolated DB. |
| S4 | In progress | c03dd04, scripts/discovery and tests/pdf-evidence.test.js. Vercel passed. [22 cases](PDF-EXCEPTIONS-20261228.md) need offline reproduction and verification. |
| S5 | Blocked | December 28 encrypted archive and matching local key unavailable. Restore and compare per §10. |
| S6 | Pending | Rebuild staging, test Studio, browser behavior, search, media, security and quotas per §§5–11. |
| S7 | Blocked | Release requires completed checks and explicit production approval. Rollback in §12. |

## 28 December · updated after new publication

See [new recovery and staging results](RECOVERY-STAGING-20261228.md) for evidence and next actions. These statuses supersede the earlier checkpoint.

| ID | Status | Evidence and next action |
| --- | --- | --- |
| S5 | In progress | Fresh encrypted database and comparison snapshot verified locally. Full PostgreSQL and media restore still pending. |
| S6a | Completed and verified | Supabase public projection matched 299 notices, 480 terms and 1,725 links. Separate schemas, 29 RLS tables. |
| S6b | In progress | 298 revision-matched jobs. Re-index the new notice and verify the 22 earlier PDF exceptions. |
| S6c | Pending | End-to-end hosted preview, runtime provider routing, credentials, load and visual verification. |
| S7 | Blocked | Preserve main fc344d3 and rerun checks. No production migration or release approval yet. |

## 29 December 2026 · preview indexing

- S6a verified. Production, Neon preview and isolated Supabase staging share all 299 published IDs and revisions. 176 past deadline and 123 current or undated under IST. Production and Neon preview have identical ordered digests of public title, category, region, description, dates, source and PDF references and normalized terms. Term IDs differ, so reconciliation used kind and name.
- S6b notice coverage verified. Trial 710c3f5 ran five targeted workers only on the pinned preview. The temporary hook was removed. Supabase now has 299 revision-matched IDs, 3,364 parts, 3,331 distinct passages, 3,046 PDF parts and zero missing jobs. SHA-256 and 384-dimensional vector checks passed. The web preview still uses its Neon search database.
- S4 in progress. Supplement the earlier 22-item PDF register with [OAV Kashipur, Rayagada](https://rayagada.odisha.gov.in/sites/default/files/2026-12/Guidelines%20and%20Application%20Forms%20for%20Engagement%20of%20staffs%20in%20Boys%20Hostel%20%28NON-KGBV%29.pdf), ID ab552234-2d0e-4e87-b370-27ea79fadf16. Three notice passages, zero PDF parts. Extraction returned no selectable text. Verify offline OCR against the original pages. Four bounded retries returned PDF download failed (168c4b7c-1cf9-407f-a7a3-eda96b43b6df, 1dc2bc03-67ee-4bc0-9d24-b6cf179dfc46, 4aa4e359-2f59-49e6-98cc-527040ad6363, 0d020d83-47e0-4903-9510-1d723e95d5d1). The two earlier failed jobs retained their 64 combined PDF parts. 276 ready and 23 partial, including 12 without selectable text, four failed downloads, six unresolved fetch/extraction errors and one sparse scan. No forced retries.
- S5/S6c/S7 remain open. The previous backup passed the packaged offline verifier again. Full PostgreSQL replay, private media, Supabase runtime binding, hosted acceptance and explicit production authorization remain outstanding. Production stayed on main fc344d3 during this checkpoint.
