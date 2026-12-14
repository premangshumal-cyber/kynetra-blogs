# Kynetra Academic & Careers architecture

> **[14 December 2026 review](docs/RELEASE_REVIEW_20261214.md)** · The Pages preview uses a read-only staging snapshot. Direct exclusions cover 54 canonical notices. All 130 would be asset-first in the unqualified Workers configuration.

## Infrastructure staging

Kynetra’s public staging site uses Cloudflare Pages. A release contains the original portal HTML, the sitemap and RSS feed, public media addressed by SHA-256, and search data split by category. The build uses the same templates as the Vercel reader. An isolated Neon database and a branch-scoped Vercel preview serve as the staging administration environment.

The generator reads published and archived records inside a repeatable-read transaction. It omits future, deleted and draft records. It materializes populated and empty subject pages, regions, named institutions, category routes and individual notices. The edge serves ordinary routes from assets. Search reads public category shards and applies the existing synonym dictionary, filters, pagination and Kolkata calendar rules. Ordinary reads and searches require zero Neon connections. Static HTML reflects the last successful release. Scheduled publication and deadline transitions require a new release to refresh every HTML page.

The staging project carries no production custom domain. See TASKS.md for the current release state and remaining checks.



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

## Final staging delivery

Cloudflare serves 623 HTML files and 115 public JSON projections in the 774-file release. Six minified public scripts and styles have content-based URLs and immutable browser caching. The public URL of each notice and PDF is preserved. HTML responses revalidate in the browser and carry a 30-second shared lifetime, a 15-second revalidation window and a 60-second error allowance. Filtered listings use request-specific HTML and have a private cache policy. Direct public access to internal projections returns 404.

Studio uses the protected Vercel branch preview and its own staging database. Same-origin public form POSTs pass through a small Pages action handler using a separate limited database role. Search, reading and PDF downloads use only static assets. The final 60-second outage exercise omitted all database and Studio bindings.

## 12 December 2026 — production readiness audit

Production still uses Vercel SSR and the existing Neon database. The integrated static candidate preserves current experience assets. Ordinary HTML still invokes the Pages Worker via `/*`; query-bearing existing URLs and private-route guards prevent a blanket path exclusion. A production static-first routing design and hosted acceptance are mandatory before cutover.

[DNS audit evidence](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/48852948329) · [Integration PR #22](https://github.com/premangshumal-cyber/kynetra-blogs/pull/22)

## Reconciled release, 12 December 2026 IST

The current release serves 54 exact notice paths and known static assets directly. Filtered listings, canonical redirects, mobile APIs and range-compatible PDFs retain their handlers. The remaining path-only routing limitation is material to the daily Functions budget.

[Release verification and outstanding gates](docs/PRODUCTION_READINESS.md)


## 13 December 2026 IST · post-correction verification

The optional asset-first configuration covers 130 canonical notices versus 54 on Pages. Keep query-sensitive listings Worker-first pending hosted measurement. See the [release review](docs/RELEASE_REVIEW_20261213.md).
