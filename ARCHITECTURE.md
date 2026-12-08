# Kynetra Academic & Careers architecture

| Component | Responsibilities |
|---|---|
| Kynetra Academic & Careers | Server-rendered public notifications, search, archives, articles, social metadata and source links |
| Kynetra Studio | Browser-based authoring, uploads, administration, monitoring and recovery at /studio |
| Kynetra Core | Vercel functions in Singapore, PostgreSQL, private Blob storage, indexed search and notification lifecycle |

Publication status is evaluated using the database clock. Opening and closing dates use Asia/Kolkata. The closing date is inclusive. Published, expired notices remain addressable through the archive. A withdrawn draft or deleted record is inaccessible, including an otherwise unreferenced PDF.

The homepage reads bounded notice and article summaries. The CDN can reuse its response for at most 29 seconds, shortened at midnight India time, scheduled publication or an ad boundary. Filtered pages, details and privileged APIs bypass shared caching. Rich article editing and PDF processing load on demand in Studio.

The reader function renders article and index HTML with metadata on the server. The old query-string article URL redirects to the canonical route. Both the editor and reader use the same article stylesheet and sanitised HTML representation. PostgreSQL stores each article and campaign as a separate JSONB record with indexed identity and publication fields. A locked content clock retains old client conflict semantics. Article revisions, previous slugs, object references, users, sessions, appearance history, activity and aggregate counts have their own tables. Each save combines metadata, references, revision history and the new clock value in one transaction.

Use lib/repository.js for article mutations, lib/accounts.js for database credentials and roles, lib/preferences.js for theme tokens, and api/media.js for direct-upload authorisation and visibility. Media bytes live in private object storage. The Studio shell, worker and local recovery storage can operate offline after installation on the device.
