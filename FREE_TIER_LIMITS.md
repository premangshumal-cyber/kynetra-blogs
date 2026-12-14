# Free-tier limits and operating controls

> **[14 December 2026 review](docs/RELEASE_REVIEW_20261214.md)** · No paid plan or overage agreement was accepted. Check Vercel Hobby use before enabling advertising. Pages and Workers request accounting differ.

| Resource | Observed or documented limit | Control and remaining evidence |
|---|---|---|
| Cloudflare Pages Free | 500 builds/month, 20,000 files, 25 MiB per individual file | Generator rejects oversized files and stops below 19,001 files. Staging publisher counts monthly project deployments, warns at 50/75/90/95% of a 400-deployment internal budget and stops at 380. Account-wide usage is a separate check. |
| Cloudflare Workers Free | Daily request and per-invocation CPU limits apply to Pages Functions | Static assets can bypass the Worker. Measure actual usage for HTML, filtered search and PDF compatibility paths. Account-wide alerts remain to be verified. |
| Neon Free | Provider lists 100 CU-hours/month per project, 1 GB storage and 5 GB egress per project | Production project reports a 1 GiB logical size limit. Public rendering runs offline. Staging is isolated and capped at 0.25 CU. Monitor compute, storage, retention and egress in the organisation console. |
| GitHub Actions | Standard hosted runners for a public repository are free | One concurrent staging publisher, 18-minute timeout, no paid runners. Do not upload unrestricted production backups or credentials as artifacts. |
| Vercel | Hobby is restricted to personal, non-commercial use; advertising can affect eligibility | Project billing API did not supply a cost statement. Confirm the applicable plan and terms before an advertising-supported deployment. Avoid raising limits or enabling a paid plan. |
| PDF hosting | Three verified local PDFs use 2,595,400 bytes in the initial bundle | Static delivery avoids R2 subscriptions. External institutional PDFs remain at the official source. Monitor bytes and verify new media against its content ID. |

At quota pressure suspend staging regeneration first, keep the last verified release, and preserve reading and downloads. The project-specific deployment counter does not cover other Pages projects, Worker CPU, GitHub minutes or Neon egress. Provider-wide warnings and the monthly invoice still require verification.

Sources: [Pages limits](https://developers.cloudflare.com/pages/platform/limits/), [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [Cloudflare terms](https://www.cloudflare.com/terms/), [Neon pricing](https://neon.com/pricing), [Vercel fair use](https://vercel.com/docs/limits/fair-use-guidelines), [GitHub Actions billing](https://docs.github.com/en/actions/concepts/billing-and-usage).

The account lookup reported Vercel Hobby. No plan, subscription or spend limit was raised. The billing endpoint did not return an invoice or cost statement. The final release used 774 files, including three verified PDFs totalling 2,595,400 bytes. File reads and searches completed with Neon disconnected. This reduces exposure to database compute charges, while Pages Functions invocations and account-wide usage still need monitoring.

Cloudflare confirmed that the owner saved an email alert for more than 50,000,000 Workers requests in a rolling seven-day period. A subsequent policy lookup verified that the alert is enabled. It provides a traffic notification. Daily free-tier usage and spending require separate monitoring.

## 12 December 2026 — production readiness audit

No paid product or capacity increase was requested. Cloudflare API and billing are unavailable in this session; actual invoice and current pending-zone record count cannot be independently retrieved. Vercel's wildcard explains the scanned expansion, but deletion requires full zone exports. The Workers Free daily limit is 100,000, not the historical seven-day alert threshold. Vercel Hobby commercial eligibility remains unresolved.

[DNS audit evidence](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/48852948329) · [Integration PR #22](https://github.com/premangshumal-cyber/kynetra-blogs/pull/22)

## Reconciled release, 12 December 2026 IST

Nine deployments were counted on the isolated Pages project for December. The 842-file release remains within the free plan file limit. The 100,000 daily dynamic request budget is shared across Workers and Pages Functions. Billing records and commercial eligibility still require confirmation.

[Release verification and outstanding gates](docs/PRODUCTION_READINESS.md)


## 13 December 2026 IST · post-correction verification

Two-hour dispatch allows 372 scheduled opportunities in 31 days, with a separate cap of 380 project deployments. Check account-wide consumption and commercial eligibility before enabling. See the [release review](docs/RELEASE_REVIEW_20261213.md).
