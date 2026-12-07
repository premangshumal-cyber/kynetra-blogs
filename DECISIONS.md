# Phase 1 decisions
- Dependency-free static public landing page to establish deployment safely. No fake articles or active ad scripts.
- Electron desktop prototype with local drafts only; no credentials or privileged API exposed. Rich text support is limited; local storage is not suitable for production media.
- Next phase: shared authenticated API, PostgreSQL, object storage, common article renderer, robust DOCX conversion, revision history, ad slot config, scheduled publishing and tests. No paid service or domain migration without verification.
- Windows installer not yet built; dependencies need audit and pinning before release.
