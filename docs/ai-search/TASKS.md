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
