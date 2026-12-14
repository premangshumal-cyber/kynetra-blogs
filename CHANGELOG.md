# Changelog

> **[14 December 2026 review](docs/RELEASE_REVIEW_20261214.md)** · Added hosted status-by-ID comparison, bounded read retries, receipt validation, optional preview Access checks and signed loopback Studio lifecycle tests. No design changes.

Active development covers Kynetra Academic & Careers, browser-based Kynetra Studio and Kynetra Core. Earlier release records below describe their original scope.

## Infrastructure development branch · 11 December 2026

Added a publish-time static generator, named public route coverage, category search shards, a Cloudflare Pages staging Worker, verified local PDF assets, mobile API projections, deterministic restore checks, a bounded staging uploader and repeatable acceptance tools. Production migration is awaiting the gates in TASKS.md.

## 0.3 publishing workspace

- Verified recovery copy of the original private content. Added backup integrity tools, an opt-in PostgreSQL store and a transactional migration rehearsal.
- Introduced server-rendered Kynetra article and archive pages, canonical article links, a sitemap, RSS, responsive typography, cover images, a reading outline, native printing and colour themes.
- Replaced the previous editor with ProseMirror, a ribbon, local recovery, workspace tabs, document preview, responsive tables, image editing and LaTeX input.
- Moved Word conversion to a bounded, local Open XML worker. Attached images are separate objects. Responsive content and an author-supplied original-layout PDF can coexist.
- Added article scheduling, archive, trash, duplication, optimistic conflict handling, database-backed revision history, redirects, named users, validated theme publishing, and aggregate activity reports.
- Updated Windows packaging, artwork, window and menu behaviour, installer checksums and CI install/launch/uninstall checks.

## Existing production baseline

c86d7e9 added imported-title handling, heading styles, save validation and unsaved export. The older published content and its private legacy key are retained for recovery.

The release also preserves combined row/column spans during Word import. Large legacy saves now use the strong storage validator. PostgreSQL retains article, campaign and theme documents as JSON objects across real client connections. Production migration verifies an immutable backup and uses a conditional write to protect concurrent editorial changes.

## Final staging verification · 11 December 2026

Verified independent database, private Blob and configuration restores. Added isolated public form handling, protected Studio routing, validated single-range PDF streaming and immutable public scripts/styles. Batching reduced public generation from 154 SQL queries to 49. The release now also preserves the nationwide jobs facet and validates internal links before publication. The final candidate passed 50 automated tests and 92 public screenshot comparisons. The Studio comparison passed 12 pairs. TASKS.md records open production gates.

## 12 December 2026 — production readiness audit

Added read-only parent/authoritative DNS and HTTPS audit scripts/workflow; verified mixed delegation, Vercel wildcard and mail inconsistency; fixed staging publisher branch/ref metadata and added fail-closed staging target checks. These changes are on the integration candidate, not production.

[DNS audit evidence](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/48852948329) · [Integration PR #22](https://github.com/premangshumal-cyber/kynetra-blogs/pull/22)

## Reconciled release, 12 December 2026 IST

Deployed the reconciled 130-notice preview, including external institutional PDF preservation and deterministic subject ordering. The protected Vercel editorial preview now revalidates on each read after Studio changes.

[Release verification and outstanding gates](docs/PRODUCTION_READINESS.md)


## 13 December 2026 IST · post-correction verification

1d2c9a6 adds conditional mobile validation, staging noindex checks, full compatibility PDF comparisons, withdrawal eviction and an opt-in schedule dispatcher. See the [release review](docs/RELEASE_REVIEW_20261213.md).
