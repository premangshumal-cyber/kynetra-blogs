# Public experience improvements

## Design decisions
- Keep the existing portal and detail stylesheets, theme variables, fonts, breakpoints, routing and database.
- Use a shared interaction stylesheet after the existing page stylesheet.
- The real title anchor is the keyboard-accessible card destination; avoid duplicate tab stops and never intercept card actions, text selection or modifier clicks.
- The fixed deadline bar only appears on open application notices with a closing date; use validated official links, not an unverified application URL. Original inline links remain available without JS.
- Progressive search enhances uncomplicated /notifications and /archive listings, replacing the full main area rather than leaving stale counts, filters or pagination. Subject-finder and campaign-bearing pages use normal SSR navigation. Browser history and errors use normal navigation.
- The enquiry form retains its existing no-JavaScript message and its JSON submission path.
- The existing manifest is retained. One shared root-scoped service worker now serves separate versioned public and Studio caches. Public navigation is network-first; offline copies are clearly labelled, read-only, limited to 32 previously visited query-free pages and expire after 24 hours. Search terms, private routes, management APIs and eligibility answers are never cached by the public cache. Studio shell is prepared only for Studio users.
- Build-time CSS splitting defers explicitly hover-gated interaction rules using an external script and a noscript fallback, without changing security headers. All layout, responsive and normal paint rules remain blocking; this deliberately avoids an unverified first-paint layout change and duplication of full stylesheets in SSR HTML.
- Keep sin1. Mumbai bom1 is an operations option only after verifying hosting plan, database region and latency; no infrastructure settings changed.

## Release checklist and automated coverage
- GitHub CI runs the existing build, unit tests and notification/workflow browser checks against a disposable database. New browser checks cover card activation, reduced motion, scroll controls, progressive search, offline reading and no-JS links. Verify the final commit's CI result before release.
- Vercel preview SSR returned HTTP 503 before the final changes, while static assets loaded and production returned 200. Preview does not have working publishing storage; do not change production secrets or database configuration to bypass that restriction.
- Run npm test and npm run build.
- Verify 375px, 720px and desktop listing/detail/archive/search/404 pages in a Vercel preview.
- Verify keyboard navigation, skip link, focus after back-to-top, image dialog Escape and download, card nested actions, and reduced-motion behavior.
- Verify open/closed/upcoming notices, missing PDFs and URLs, examination and results notices.
- Verify search success/failure, history, category changes, result counts, pagination, filters, subject chips and normal SSR with JavaScript disabled.
- Verify Studio service worker, eligibility checker, theme persistence, comments, enquiries and analytics behavior.
- Test with a screen reader and check no sticky controls obscure content.
- Confirm no changes to database, routes, security headers or SEO markup generated on the server.
- Merge only after preview and regression checks pass.

## Reconciled release, 12 December 2026 IST

CI exercised Chromium, Firefox and Windows Edge. The hosted release matched 671 expected files and passed 152 separate checks. The six live screenshot pairs matched. Exact visual parity across every route remains open.

[Release verification and outstanding gates](docs/PRODUCTION_READINESS.md)
