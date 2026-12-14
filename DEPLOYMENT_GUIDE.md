# Deployment and migration

> **[14 December 2026 review](docs/RELEASE_REVIEW_20261214.md)** · Use integration/infra-experience only for the protected Pages publisher. Verify both hosts against the new seal and preserve the web routing diff. No production rollout is authorised until all gates pass.

The authorised target is the GitHub branch infra/performance-upgrade and the isolated Pages project kynetra-infra-staging. Its pages.dev hostname is separate from kynetra.in. The former Vercel production deployment at c94cfd4 remains the rollback reference recorded at audit.

1. Build the reviewed source with npm ci and npm run build. Run npm test.
2. Open a read-only publication connection to the intended data source. Generate a new directory with node scripts/static-release.mjs NEW_DIRECTORY. Review the revision, inventory, private bypass, links, PDF hashes and file limits.
3. Use the staging-only publisher or direct uploader. It checks missing content hashes before upload. Static objects can be retried. A deployment is submitted only after all required files are available. An ambiguous deployment response requires a project-history check before resubmission.
4. Confirm the hosted /_release.json revision, sitemap bytes, canonical URL, an ordinary notice, search, GET and Range for a PDF, mobile API, authentication and an isolated Studio publish/withdraw cycle. Verify a failed build leaves the old deployment accessible.
5. Before cutover capture current DNS, TTLs, nameserver delegation, email MX/TXT, certificate settings, Vercel aliases, the current deployment ID, complete database and private Blob backups, and a fresh content delta. Confirm the provider permits the site's commercial use within the spending constraint.
6. Submit the exact DNS diff, target deployment, rollback target and expected propagation window for explicit approval. Production DNS, production database destruction and final migration each require explicit authorisation.
7. After an approved migration verify HTTPS, apex and www redirects, indexed notice URLs, robots, canonical tags, feed, public PDFs, Studio sign-in, search and email DNS. Monitor resource usage and error rate. Roll routing back to the recorded Vercel destination for a material regression. Preserve all production data and both deployments throughout.

The staging noindex header must not be used in production. The current staging publisher limits itself to a pages.dev-only project. GitHub scheduled workflows execute from the default branch. Registering a workflow file only on a development branch does not activate its schedule.

## Observed DNS baseline

A recursive DNS lookup returned four BigRock nameservers for kynetra.in, one A, two MX, one apex TXT, three CAA, zero AAAA and zero DS answers. The www CNAME resolves separately. Vercel reports an externally managed domain that passes its configuration check. Cloudflare's connected account returned zero exact-name zones. A recursive lookup is not an authoritative zone-file export. Obtain the registrar's complete export, including any DKIM selectors and service subdomains, before proposing delegation. Keep mail records and the Vercel rollback target in that diff.

## Staging acceptance and rollback record

The verified [immutable staging deployment](https://c82a5721.kynetra-infra-staging.pages.dev) corresponds to 9dd9555. Its release revision is 0ed0339edb199bed2b1ce287a0ad19e0b61682cb06c13b25c91555a0adf626b3. The Vercel apex inspection identified dpl_AgbDSbFBKNJYeTu4BSZCfJ3yErJg as the production rollback deployment. Recheck both IDs and ownership immediately before cutover.

The staging publisher needs a read-only staging database connection, Pages deployment permission, Cloudflare account ID and a staging-only Vercel preview bypass for newly uploaded protected media. Put those bindings in the protected kynetra-infra-staging Actions environment. Existing public files are reused from staging. An actual unattended run and a signed-in edit/withdraw cycle are still outstanding. The configured two-hour interval may delay deadline and editorial updates by a full interval plus build time. Evaluate that delay before cutover.

The recovery rehearsal corrected a title, archived the notice, rebuilt, withdrew it and verified its absence from the sitemap and public detail index. It also injected invalid PDF bytes and verified that the failed build left the preceding revision available.

## 12 December 2026 — production readiness audit

Updated rollback reference: main 4648a0c, production dpl_GpNRW6NxBRNyNbN1kugQzvD4eRMt, kynetra-blogs-foo6vqw45-premangshu.vercel.app. Two registry servers returned eight delegated NS (four BigRock, two Vercel, two Cloudflare). BigRock apex A 216.198.79.1, WWW CNAME b7f9c099daeb55aa.vercel-dns-017.com., Google MX smtp.google.com priority 1; Vercel zone lists Zoho MX priority 10 and system wildcard ALIAS. Cloudflare NS refuse. Preserve both source zones; obtain exact exports, intended mail provider, Cloudflare assigned nameservers and DNSSEC state; do not append nameservers. After reconciled DNS-only activation, verify email, HTTPS, then scoped proxy/cache rules. Production deployment is not approved by the remaining technical gates. The new staging-only workflow is explicitly gated and uses the reviewed integration ref and correct upload metadata; no default-branch schedule is enabled.

[DNS audit evidence](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/48852948329) · [Integration PR #22](https://github.com/premangshumal-cyber/kynetra-blogs/pull/22)

## Reconciled release, 12 December 2026 IST

Use the reconciled-release application cutover and rollback procedure in the current readiness report. The staging release contains noindex. The live Vercel rollback deployment is `dpl_GpNRW6NxBRNyNbN1kugQzvD4eRMt`. The loopback reversal recovered the previous release revision.

[Release verification and outstanding gates](docs/PRODUCTION_READINESS.md)


## 13 December 2026 IST · post-correction verification

The default-branch scheduler is prepared on integration only. It requires explicit opt-in, integration-only environment protection and a verified isolated publisher. Never run staging on production data. See the [release review](docs/RELEASE_REVIEW_20261213.md).
