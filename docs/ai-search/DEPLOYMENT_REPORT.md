# Release decision · preview only

**Hold production.** [Draft PR 30](https://github.com/premangshumal-cyber/kynetra-blogs/pull/30) tracks feature/hybrid-ai-search. The reviewed application commit d55d22e5c00dfb9d0287c318d00a63911b052085 is live at the [protected Vercel preview](https://kynetra-blogs-hq0d16560-premangshu.vercel.app), deployment dpl_9N69FUjYvG6UB6tE4rtTiALtJXJ9. Later documentation-only commits may create additional preview IDs. No preview was promoted. Vercel authentication may be required.

Production main was 327bc698ca917a1332b1e4b0404aa3ecd43d1f9d at the audit, READY on dpl_Ag6oAWqSTk4GLWJ669gd2woyaSDE. The Neon production database had no discovery schema and remained at 267 public records in the last count. No production notices, existing staging data, DNS, origin, nameservers, SSL, email, advertising, accounts or billing settings were changed by this work.

The search preview uses the dedicated Free Neon project kynetra-search-preview and branch-scoped Vercel credentials. It is a snapshot with fields needed for search, not a clone of Studio authentication, private objects, amendments, custom pages, full application metadata or production editorial workflows. Never point production at this database. No new backup of production has been verified. The earlier infrastructure recovery evidence applies to an older inventory.

The old integration branch at a4f1ada remains separate. PR 22 includes a static publication path requiring explicit dynamic search routing and cache review, and PRs 23 and 25 change Studio. Compare their latest states before merging. Keep the original responsive implementation, mobile preload, service worker and removal of the floating Top button.

Release requires a new verified recovery point, hosted authenticated Studio lifecycle, unattended worker operation under free limits, validated deployment terms, current ID and PDF reconciliation, privacy review, acceptable mobile performance and repeatable failure recovery. Do not use a prior success or a preview database as a production restore point.
