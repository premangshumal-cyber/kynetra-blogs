# Security report

> **[14 December 2026 review](docs/RELEASE_REVIEW_20261214.md)** · Staging fails closed at quota exhaustion. The publisher now rejects missing or invalid branch receipts. Access authentication remains unconfigured. Historical deployments remain a release gate.

The staging release is built from explicitly visible notices. Public media are discovered from rendered links and copied only after validation against their content hash. A valid identifier alone does not expose a private object. Search projections omit Studio identities, session digests, enquiries and drafts. Recovery packets contain private records and are encrypted independently of the public deployment.

The original Studio protects session cookies with Secure, HttpOnly and SameSite=Strict. Its authenticated actions use role checks, bound SQL parameters and origin checks where appropriate. The existing public CSP restricts script, frame and object sources. Pages includes nosniff and noindex on staging. Dynamic HTML and private responses have explicit cache policies. A hosted check confirmed a draft route and direct search-context access returned 404. The production dependency audit returned zero advisories in the lockfile tested.

For a credential incident revoke the affected scoped provider credential, change its deployment binding, invalidate affected Studio sessions under authorised incident procedures, rebuild from a reviewed branch and verify an isolated sign-in before routing traffic. Do not publish session records, dumps, private keys or provider tokens in release logs.

Pending checks include hosted authenticated Studio actions, production-safe form relay, provider-wide quota enforcement and post-cutover response headers. Passing the checks above is not a full penetration test.

The staging action credential has zero SELECT privileges on the inbox and Studio sessions, zero UPDATE privileges on opportunities, and only the required INSERT columns for enquiries. The action gateway rejects cross-origin submissions, non-JSON payloads, administrative action names and oversized bodies before opening a database connection. Staging has its own limited-rate buckets. Blob recovery runs only for an explicitly pinned preview commit. The ephemeral recovery role has been disabled.

The cross-provider staging form rehearsal returned 201 and read back exactly one synthetic enquiry from the isolated database. The final hosted private-draft and direct index probes returned 404. The protected Studio entry page returned 200 via authenticated Vercel transport. A hosted administrator edit through the scheduled publisher remains open.

The final native PostgreSQL test suite passed all 50 tests. Two independent Chromium workflows also exercised Studio publication, private draft visibility, PDF upload and extraction, archived listings, ad controls, contact submission, revisions, SEO and snapshots against isolated fixtures.

## 12 December 2026 — production readiness audit

Public audit contains no secret values and redacts TXT content and SOA contact values in current script. Parent delegation includes two Cloudflare servers that refuse queries, and BigRock/Vercel serve different zones. Do not change delegation until reconciled. Current Vercel preview uses a sensitive, branch-scoped read-only staging database binding; existing Studio write credentials are not copied. Protected environment and explicit publisher opt-in required; no production secrets retrieved or modified. Branch protection administration unavailable.

[DNS audit evidence](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/48852948329) · [Integration PR #22](https://github.com/premangshumal-cyber/kynetra-blogs/pull/22)

## Reconciled release, 12 December 2026 IST

The final hosted crawl verified staging noindex, private-route rejection and protected Studio routing. Temporary named-editor sessions and the rehearsal-specific Vercel share were revoked. Exact inspection of the production apex alias and its deployment returned no sharing entries. Prior immutable releases remain a withdrawal acceptance gate.

[Release verification and outstanding gates](docs/PRODUCTION_READINESS.md)


## 13 December 2026 IST · post-correction verification

Content revisions now rotate offline cache keys. Confirmed withdrawal removes saved slugs and listings. Historical host access remains a separate unresolved risk. See the [release review](docs/RELEASE_REVIEW_20261213.md).
