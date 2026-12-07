# Architecture

The baseline is a static reader and Studio, a Node function, a private Singapore Vercel Blob store and an Electron shell. The existing content key is `kynetra-v2/state.json`. Studio posts a bearer token and global revision. Writes use a Blob ETag. The source caps total state at 3,000,000 bytes and converts DOCX using Mammoth inside the function.

Production, preview and development currently share the Blob variable. The administrator credential is scoped to production. Preview writes must use a separate namespace or database. The deployment reported Node 26.x at the project level while package.json requested 22.x.

## Target storage

PostgreSQL holds article metadata, revisions, publication dates, campaign configuration and asset references. Private object storage holds separate immutable media. Conversion runs locally, outside the function payload limit. Database adoption requires verified source and rollback snapshots. The public feed is insufficient to recover drafts, inactive ads or revision history.

## Implemented components

The reader function renders article and index HTML with metadata on the server. The old query-string article URL redirects to the canonical route. Both the editor and reader use the same article stylesheet and sanitised HTML representation. PostgreSQL stores each article and campaign as a separate JSONB record with indexed identity and publication fields. A locked content clock retains old client conflict semantics. Article revisions, previous slugs, object references, users, sessions, appearance history, activity and aggregate counts have their own tables. Each save combines metadata, references, revision history and the new clock value in one transaction.

Use lib/repository.js for article mutations, lib/accounts.js for database credentials and roles, lib/preferences.js for theme tokens, and api/media.js for direct-upload authorisation and visibility. Media bytes live in private object storage. The Studio shell, worker and local recovery storage can operate offline after installation on the device. The Windows shell uses the same hosted workspace. Detailed format coverage and storage limits appear in WORD_IMPORT.md.
