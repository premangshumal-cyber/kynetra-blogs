# Infrastructure and experience integration candidate

> **[14 December 2026 review](docs/RELEASE_REVIEW_20261214.md)** · PR 22 remains a draft on integration/infra-experience. Application and CI changes through 525d41d passed the web checks and the protected publisher.

Combines production `4648a0c` and infrastructure `0a602c3` without changing either original branch or production routing. Merged overlapping portal, reader and build changes and included experience CSS and immutable offline assets in the static release.

Previous tests apply to original branches only. Before production merge rerun clean build, full PostgreSQL tests, browser tests, offline static-asset checks, static generation and notice links, visual parity against current main, PDF range/digests, Studio and publication/withdrawal tests. Verify preview isolation, backups and rollback; do not change DNS, secrets or production data without approval.

## 12 December 2026 — production readiness audit

Prior integrated commit 3e7ba5e passed 51/51 and hosted read-only Vercel preview. Later commits add the DNS/HTTP audit and staging publication safety checks. The original infrastructure branch remains intact. Production is still 4648a0c. Production release is blocked by mixed delegation, unresolved MX selection, unavailable Cloudflare/registrar access, stale staging content, fresh backup and actual integrated Pages acceptance, routing quotas and unverified hosted writes. See docs/PRODUCTION_READINESS.md.

[DNS audit evidence](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/48852948329) · [Integration PR #22](https://github.com/premangshumal-cyber/kynetra-blogs/pull/22)

## Reconciled release, 12 December 2026 IST

PR #22 delivered application commit `f977cd6` to isolated Pages deployment `57a6551e-e4ff-410e-b24f-29e0a557656f`. Native PostgreSQL CI and all browser jobs passed. The Pages preview contains 130 reconciled notices. Production still runs main `4648a0c`.

[Release verification and outstanding gates](docs/PRODUCTION_READINESS.md)


## 13 December 2026 IST · post-correction verification

Draft PR 22 remains unmerged. Integration code 1d2c9a6 passed all three CI jobs in run 49018496333. Production remains on 4648a0c. See the [release review](docs/RELEASE_REVIEW_20261213.md).

### Authenticated staging update

The fresh 17-record DNS export matches the reference. Pages preview cc9b30ea passed 536 checks on each of two hosts. Cloudflare assigned a separate dashboard alias. The Git branch alias still serves the older build. The staging reader now has the two missing clock-column reads. Production remains on hold.

### Protected publisher checkpoint · 13 December 2026 IST

Pages preview `b275f61a` passed 539 checks each on its immutable hostname and dashboard alias. The Git branch alias still needs deployment. GitHub now permits only the integration branch in the staging environment. Administrator bypass is disabled. The account variable is set and publishing remains off pending credential binding and a read-only rehearsal. All 60 local tests passed. Production stays on hold.
