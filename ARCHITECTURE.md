# Architecture

The baseline is a static reader and Studio, a Node function, a private Singapore Vercel Blob store and an Electron shell. The existing content key is `kynetra-v2/state.json`. Studio posts a bearer token and global revision. Writes use a Blob ETag. The source caps total state at 3,000,000 bytes and converts DOCX using Mammoth inside the function.

Production, preview and development currently share the Blob variable. The administrator credential is scoped to production. Preview writes must use a separate namespace or database. The deployment reported Node 26.x at the project level while package.json requested 22.x.

## Target storage

PostgreSQL holds article metadata, revisions, publication dates, campaign configuration and asset references. Private object storage holds separate immutable media. Conversion runs locally, outside the function payload limit. Database adoption requires verified source and rollback snapshots. The public feed is insufficient to recover drafts, inactive ads or revision history.
