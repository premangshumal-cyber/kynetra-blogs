# Decisions

> **[14 December 2026 review](docs/RELEASE_REVIEW_20261214.md)** · Keep the live Vercel route unchanged. Fail closed is now selected on isolated Pages. Do not enrol in services requiring overage authority under the current budget.

## 11 December 2026 · infrastructure staging

- Retain the existing HTML renderer, source stylesheets and compatibility URLs. Exact before/after screenshots can then test the infrastructure change independently from a redesign.
- Use Pages assets for public HTML and already-public local PDFs. Regenerate an allowlist from rendered public content and reject mismatched SHA-256 hashes. This avoids a new chargeable storage product.
- Keep search indexes in category shards at the edge. A search request transfers rendered results to the visitor. Private Studio tables, sessions and editorial correspondence stay outside the release.
- Use a separate staging database populated from published content. Keep the recovery clone separate from the Studio writable database.
- Keep production Vercel, email records and registrar delegation in place pending a successful dress rehearsal and explicit cutover approval.

## 10 December 2026

Keep the public site, web Studio and shared Core on the existing deployment. Reuse the portal shell for public information and error pages. Keep legacy data recoverable without exposing an article workflow. Limit indexing to populated destinations. Preserve user-edited metadata and separate application links from PDF links. Keep private enquiries outside publishing restores. Keep Search Console exports in the administrator’s browser. Verify long real-world deadlines on narrow screens.

## Historical decisions

Active development covers Kynetra Academic & Careers, browser-based Kynetra Studio and Kynetra Core. Earlier release records below describe their original scope.
- Private Blob JSON state, conditional writes, size cap and public filtering. Small-site MVP, not scalable database.
- Owner configures administrator token directly in Vercel; fails closed if unset.
- Mammoth converts supported DOCX structures; fixed-page fidelity, equations, floating elements and advanced formatting need richer importer.
- Desktop wrapper uses online editor; unsigned installer CI-generated.
- Domain cutover requires verification; preserve mail records.

## 0.3 implementation

- Keep the original Blob key and emergency owner access during migration. PostgreSQL is selected only when DATABASE_URL is configured. Use separate staging and production database credentials.
- A protected one-off preview on ops/verify-legacy-backup copied the private source to a content-addressed recovery object and re-read it. SHA-256 was 817c865b19beabddf2a3080f85138a4a15a5c72b369bc215f3d76ea2081f6141. The snapshot contained one article, zero campaigns and version 1.
- Choose ProseMirror for typed document structure, undo/redo and table operations. Use a separate worker for OOXML parsing and extract real media before publication.
- Provide responsive HTML and an optional author-supplied PDF. Preserve the original Word file on explicit selection because retained originals consume the Hobby storage allowance.
- Use a restrained journal masthead, self-hosted Spectral and Work Sans, system-script fallbacks, editorial rules and real article content. All homepage listings come from published records.
- Use sortable metadata, text search, real UTC aggregate activity and opt-in measurement. No unique visitor or revenue estimate is generated.
- Deliver unsigned preview installers while code signing requires an external certificate. No hosting upgrade, domain transfer or DNS change is part of this revision.

For the final release, minify six public script/style assets into content-hashed paths while preserving their original URLs. This permits long browser caching for immutable files and short shared caching for editable HTML. A full repeat of the public screenshot comparison passed. Batch the existing public detail projection once per build because 106 individual reads produced identical results and unnecessary round trips.

## 12 December 2026 — production readiness audit

Use the integrated branch, not the stale infrastructure-only branch. Keep production and all existing DNS records unchanged until the authoritative zones and mail destination are reconciled. Do not treat expanded wildcard scans as explicit records. The two-hour staging schedule is withheld; the integrated publisher now requires an explicit opt-in, matching ref and isolated Pages project.

[DNS audit evidence](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/48852948329) · [Integration PR #22](https://github.com/premangshumal-cyber/kynetra-blogs/pull/22)

## Reconciled release, 12 December 2026 IST

Production is the content authority. The release check compares entire ID sets and archived/open memberships independently, plus full editorial metadata and taxonomy. Future staging acceptance fixtures must be outside the production allowlist.

[Release verification and outstanding gates](docs/PRODUCTION_READINESS.md)


## 13 December 2026 IST · post-correction verification

Keep Pages as the isolated baseline. No production route is selected. Dispatch only to the integration branch under explicit opt-in and rotate offline caches with content. See the [release review](docs/RELEASE_REVIEW_20261213.md).
