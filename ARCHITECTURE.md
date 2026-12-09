# Kynetra Academic & Careers architecture

| Component | Responsibilities |
|---|---|
| Kynetra Academic & Careers | Public server-rendered notice discovery, official links, RSS, supporting pages and SEO |
| Kynetra Studio | Browser-based publishing, verification, campaigns, contact triage and administration at /studio |
| Kynetra Core | Vercel functions, Neon PostgreSQL, private object storage, search and time-based visibility |

## Reader and discovery

The reader resolves an active database and routes requests to the portal, supporting-page renderer, feed or sitemap. All human-facing pages reuse the portal frame, including the generated fallback 404. The archived publishing engine and desktop source remain for compatibility. No primary navigation leads to a blog editor. The former article index returns 410. The reader can still serve a released legacy document with the current frame, subject to the existing visibility rule.

The public SQL predicate excludes drafts, deleted documents and unreleased schedules. Application dates follow Asia/Kolkata. Archive membership is evaluated at query time. The CDN lifetime of the public listing is bounded by the next publication, campaign transition or local midnight, with a maximum of 59 seconds. Studio requests use private storage and authenticated server routes. The read-only mobile API has its own cache validators and shares the portal data.

Notice URLs end with the record UUID. A changed title preserves resolution and emits the current canonical. Empty subject and state collections remain usable and are excluded from the sitemap. Institution collections require at least two released notices and an unambiguous slug. Generated JobPosting markup depends on explicit visible information and current status. No job data is inferred from a generic institutional listing.

## Storage and permissions

Versioned editorial pages use plain text, a draft, a published document and up to twenty prior versions. Missing published content falls back to reviewed application text. Enquiries require same-origin submission, input validation, consent and rate limits. Only administrators can read or change the inbox. Publishing recovery excludes private correspondence. Owners should separately define retention and recovery requirements for enquiries.

The search dashboard reads public records and aggregate counts. Search Console CSV analysis runs locally in the Studio tab with no tokens or exports copied to the server. A browser session with Google does not provide a persistent Search Console integration.
