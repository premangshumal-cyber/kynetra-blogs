# 28 December 2026 · recovery and Supabase staging

This checkpoint supersedes the earlier figures in [the initial review](RELEASE-20261228.md). Production remains on Neon. No production credentials, publishing records, DNS settings or deployments were changed by this migration. Keep release on hold.

## Latest evidence

- Production moved independently to fc344d3 (Vercel dpl_DrnrH88zEapYn8iJt5NK8dFQvuVa). Its nine deployed Studio email files do not overlap the search changes. Preserve these exact files. The old main and 1cc1d36 [CI result](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/52314004069) are historical. All 78 tests passed, none skipped. Chromium, Firefox and Edge passed on that revision.
- A new read-only production snapshot observed 304 notices, including 299 published, 5 deleted and zero drafts. Of the published set, 132 were current or undated and 167 were past deadline under India time. There are 181 PDF sources. Production has 488 terms and 1,730 links across all states. The recent addition ab552234-2d0e-4e87-b370-27ea79fadf16 was absent from the 298-notice search snapshot.
- The earlier 298 ID and revision comparison was supplemented by matching core field, document and normalized term mapping digests. All 7 amendments, 104 populated eligibility entries and 38 research specialisation entries matched. The preview omits some internal review metadata. Repeat comparisons against the complete current set before release.
- Kynetra-Database-Recovery-20261228.zip is a new encrypted logical backup, independent of the older ZIP. SHA-256 fdd7ad3388bf40e30400de0341db4009d6ec759f2cb48b7e8e82935c4ee91244. Preserve the private key separately. No key or data file is committed. The archive is database-only. The 17 historical media objects remain unverified.
- Decryption, unpacking, source digest recheck and in-memory SQLite JSON round trip passed for 2,564 rows across 22 tables. Four sequence values and is_called flags were captured. Local PostgreSQL restore, sequence replay and application authentication remain unverified. Use the packaged verifier against an empty local disposable PostgreSQL 17 database. Keep statement logging disabled for private imports.
- Before staging, the existing Supabase comparison data was exported separately within the encrypted package. Its 267 notices lacked 32 published IDs and four revisions were stale. All 3,167 passage hashes, vector dimensions and 3,186 part references verified. The existing discovery, kynetra_bridge and managed schemas were left untouched.

## Rehearsal scope

Supabase migration kynetra_isolated_public_rehearsal_20261228 created kynetra_stage_20261228 and kynetra_stage_20261228_search on the existing preview project. All 22 application and seven discovery tables have RLS enabled. Anonymous and authenticated roles have no schema access. The schema names differ from production. No preview website or scheduled writer was pointed at them. Do not turn on the worker against the shared postgres database.

The rehearsal contains only the public projection from lib/discovery/sync.js plus opening dates. No owner IDs, source URLs, upload names, private user records or sessions were imported. Projected notices, linked terms and mappings were compared in deterministic order using PostgreSQL jsonb_agg and SHA-256 in UTC. All three matched the production projection.

| Set | Rows | Digest |
| --- | ---: | --- |
| Published projection | 299 | 6cb85d25760553b50ea0708e6a0ea9cc24b76f2db224413856e864ecb69be18d |
| Referenced terms | 480 | a17497cf76b53365080593d658263ff69f4dc96b305c9c1f712f29e7a06186cc |
| Public term links | 1,725 | 5da82f421a48a64da6c01cb49aa89ed42579ed467e00fc7e93a75dc6d0e7aff4 |

Search staging has 298 current-revision jobs, 3,361 parts, 3,328 distinct passages, 236 topics and 3,046 PDF parts. Every passage hash matched its body and every vector had 384 dimensions. Zero stale part references. The latest notice is searchable by title but awaits E5 generation and PDF processing. 276 jobs were ready, 20 partial, two failed. The [22-document register](PDF-EXCEPTIONS-20261228.md) remains open. The new PDF is pending, separate from those cases. Keep the original digests and job states.

A SQL keyword check for research returned 87 matches. Geography cosine retrieval returned five passage hits with best similarity 0.8410. These are smoke tests, not a current relevance benchmark. Database size after staging was 51 MB. The preview comparison flag was absent from Vercel metadata. Its scoped credentials alone do not enable remote ranking. Do not enable comparisons against stale data.

## Next required checks

1. Verify the media inventory and decrypt all retained uploads. Restore the full publishing archive on a trusted isolated PostgreSQL host and compare every row, sequence, role grant and authenticated Studio workflow. Do not send private SQL or keys through chat or provider query history.
2. Validate a separate runtime database, serverless transaction endpoint and session worker endpoint with database identity pins. Stage the real preview through a protected deployment. Keep comparison RPC access separate.
3. Rebuild the pending notice with the pinned local model. Recheck the PDF register with bounded OCR, source checks and manual page verification. Re-run multilingual search, archive filtering, database outage fallback, Studio and visual/performance tests. Verify static release freshness, provider meters and media caching.
4. Recheck main, preview CI, recovery and content immediately before requesting explicit cutover approval. Never restore the limited staging data into production. For rollback keep the current production deployment and Neon configuration paired. Reconcile any intervening writes before switching back.
