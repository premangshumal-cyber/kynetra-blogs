# Studio regression evidence · 14 December 2026

## Results

- Feature build passed. All 62 Node tests passed with the local PostgreSQL driver enabled and test concurrency two. A prior parallel run lost the cutover test process with no detailed failure. Another complete run had passed. No test or security condition was removed. Coverage includes isolated static generation, ID and media checks, offline withdrawal, public and mobile APIs, content revisions, role restrictions, backups, taxonomy, search, eligibility and staging guards.
- Login-only build passed all 43 main-branch Node tests locally. [GitHub Actions run 49355192729](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/49355192729) passed verify, Firefox on Ubuntu and Edge on Windows. Those compatibility jobs cover the existing workflow, not every new acceptance scenario.
- Built Chromium with local real handlers completed 20 single-click logins per identity per candidate, including Lock, refresh and session restoration. The named sequence used independent fixtures at cycle 11. A prior login-only run timed out in a named cycle under concurrent execution. The standalone rerun passed. A separate early run exceeded the configured attempt limit.
- Simulated Chromium responses covered Enter, 5 and 10 rapid activations, invalid credentials, failed login, slow list, summary retry, metrics retry, mobile tap and expired or missing cookie on reload. Each activation burst sent one login. The 600 ms delay represents a stalled read. Native password-manager autofill, a real provider cold start, expiry during a write and Safari remain unverified.
- Local recovery test restored a new notice after reload. Two immediate save clicks sent one draft write. Two publish clicks sent one publication, leaving one row at revision two. Back and forward navigation passed. Browser PDF upload, extraction, search, archive, public mobile layout, offline reading, draft visibility, campaigns, contact, page revisions, SEO and snapshot checks passed on the feature.
- Service-worker upgrade from the previous built shell passed for each candidate once the new controller took over. No API responses were found in Cache Storage. A reload before activation can still display the previous shell.
- Chromium measured zero document overflow on login, dashboard and notification editor at 320, 360, 390, 412, 768, 1024, 1280, 1440 and 1920 px. These checks do not guarantee that every control fits every software keyboard.
- Visual comparison of 12 light/dark pairs at 390 and 1280 px found six identical pairs. All sign-in pairs and both desktop editor pairs matched. Four lists changed with the filters. Two mobile editor captures also differed. Manual review of the mobile light comparison showed the same editor structure, with a small vertical shift. The strict visual check remains different from baseline.

## Reproduction

Use isolated worktrees with dependencies installed and npm run build completed on each. Supply CHROMIUM_PATH and a disposable local PostgreSQL port through KYNETRA_TEST_PG_PORT. The upgrade and visual scripts take the built original checkout path.

~~~sh
node --test --test-concurrency=2
node scripts/studio-runtime.mjs
node scripts/studio-acceptance.mjs
node scripts/studio-recovery.mjs
node scripts/studio-upgrade.mjs ../base
node scripts/studio-visual.mjs ../base /tmp/studio-comparison
node scripts/notification-check.mjs
node scripts/workflow-check.mjs
~~~

For the original baseline, run the runtime harness in the original checkout with BASELINE=1 and CYCLES=6. The delayed-response script accepts --baseline. Do not point these scripts at hosted production.
