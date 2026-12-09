# Decisions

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
