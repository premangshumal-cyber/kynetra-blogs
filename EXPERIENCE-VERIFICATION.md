# Public experience improvements

## Design decisions
- Keep the existing portal and detail stylesheets, theme variables, fonts, breakpoints, routing and database.
- Use a shared interaction stylesheet after the existing page stylesheet.
- The real title anchor is the keyboard-accessible card destination; avoid duplicate tab stops and never intercept card actions, text selection or modifier clicks.
- The fixed deadline bar only appears on open application notices with a closing date; use validated official links, not an unverified application URL. Original inline links remain available without JS.
- Progressive search enhances uncomplicated /notifications and /archive listings, replacing the full main area rather than leaving stale counts, filters or pagination. Subject-finder and campaign-bearing pages use normal SSR navigation. Browser history and errors use normal navigation.
- The enquiry form retains its existing no-JavaScript message and its JSON submission path.
- The existing manifest is retained. Public service-worker caching is deferred: Studio currently registers /studio-sw.js with root scope. A public worker must not replace that registration. Plan a tested scope migration first; never cache private routes, management APIs, personal eligibility data or unlabelled stale deadlines.
- Critical CSS asynchronous loading is deferred: the current script-src policy rejects inline onload handlers. Keep the existing render-blocking CSS until a CSP-compatible implementation and visual regression baseline are ready.
- Keep sin1. Mumbai bom1 is an operations option only after verifying hosting plan, database region and latency; no infrastructure settings changed.

## Release checklist (not yet run)
- Run npm test and npm run build.
- Verify 375px, 720px and desktop listing/detail/archive/search/404 pages in a Vercel preview.
- Verify keyboard navigation, skip link, focus after back-to-top, image dialog Escape and download, card nested actions, and reduced-motion behavior.
- Verify open/closed/upcoming notices, missing PDFs and URLs, examination and results notices.
- Verify search success/failure, history, category changes, result counts, pagination, filters, subject chips and normal SSR with JavaScript disabled.
- Verify Studio service worker, eligibility checker, theme persistence, comments, enquiries and analytics behavior.
- Test with a screen reader and check no sticky controls obscure content.
- Confirm no changes to database, routes, security headers or SEO markup generated on the server.
- Merge only after preview and regression checks pass.
