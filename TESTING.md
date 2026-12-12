# Acceptance and performance report

Active development covers Kynetra Academic & Careers, browser-based Kynetra Studio and Kynetra Core. Earlier release records below describe their original scope.

Tests use generated research manuscripts with real referenced PNG payloads, Unicode Bengali and Hindi text, Word paragraphs, bold text, colour, a table and an OMML fraction. Each DOCX is exactly its stated binary file size. Media bytes dominate the largest packages. The 200 MiB fixture contains 100 individual images and hundreds of text paragraphs.

## Reproduction

Run `npm ci`, `npm run build`, and `npm test`. Generate fixtures outside the repository with `python scripts/fixtures.py /tmp/kynetra-fixtures`. Set CHROMIUM_PATH to an installed Chrome or Chromium executable and run `node scripts/workflow-check.mjs /tmp/kynetra-fixtures`. The harness creates a temporary PostgreSQL-compatible PGlite database, uses private local object files, starts the actual HTTP handlers and drives the compiled Studio UI. Each fixture opens a fresh browser profile. The test closes and reopens Studio in that profile before publishing. The harness removes the isolated media after the run. A profile that retains large prior imports can run out of browser-managed storage; the device must have room for both the queued source and its extracted media.

The workflow signs in, imports, checks a table, image count, Unicode and equation fallback, edits, saves a draft, reloads Studio, reopens and previews the draft, publishes and reads it in a distinct unauthenticated browser context. It edits and republishes, checks enabled and disabled campaign placement, withdraws and republishes, and verifies the checksum and article in the backup. Width checks use 390, 768 and 1280 px. A separate database integration test restores a verified backup into an empty database and compares the records.

| DOCX MiB | Images | Import including local persistence | Full browser workflow |
|---:|---:|---:|---:|
| 1 | 1 | 0.17 s | 1.97 s |
| 5 | 3 | 0.18 s | 1.99 s |
| 10 | 5 | 0.24 s | 2.27 s |
| 25 | 13 | 0.36 s | 2.81 s |
| 50 | 25 | 0.69 s | 4.34 s |
| 100 | 50 | 1.42 s | 7.02 s |
| 150 | 75 | 1.76 s | 8.97 s |
| 200 | 100 | 2.32 s | 11.93 s |

These are single local Chromium runs from the account/theme revision, including responsive checks on the 1 and 200 MiB cases. Network transfer over a home connection, peak memory, Lighthouse scores and Windows hardware performance need independent measurements. Highly text-heavy or image-heavy documents can reach the documented processing budgets even below 200 MiB.

## Additional checks

The suite exercises SQL migration, checksums, exact source record equality, rejection of stale writes, redirects, revision restoration, unpublished record visibility, role restrictions, session invalidation, theme validation, UTC activity counts, SSR, template escaping, compressed XML and document-type rejection. Dependency audit at the account/theme revision reported zero known production advisories for root dependencies. This is a point-in-time result.

GitHub Actions run 47894647697 completed the generated fixture matrix and the Windows x64 build. On a hosted Windows runner, a silent NSIS install completed, the installed process launched and remained alive for the smoke interval, and the uninstall command ran. A later release job must pass its own commit's checks. Windows manual testing, Firefox/Edge coverage, assistive technology and real manuscript author review remain separate gates.

## Hosted publishing and database validation, 8 December 2026

A protected Vercel preview processed a 209,715,200-byte Word fixture containing 100 image references. Against Neon PostgreSQL and private Vercel Blob, the acceptance run verified sign-in, a draft and its private image, publication and rendered tables, an anonymously readable published image, advertisement visibility, withdrawal, republication and the backup checksum. It removed its article and campaign. The verifier ran at commit 61f60f9 against application commit 5723f8e.

A separate hosted test on the legacy backend saved and reopened a manuscript-sized object and rejected a stale editor's save. A PostgreSQL wire-driver regression test covers JSON record types, references, revisions, campaigns and appearance settings. The migration tests also exercise an edit arriving during activation.

GitHub Actions run 47903885812 passed the Chromium matrix, Firefox and Windows Edge smoke workflows, and Windows installer build, installation, launch and removal. The installer remains unsigned. These checks run on hosted machines.

## Production release evidence

The publishing workspace reached main in commit `2e49d123`. The production build verified all records and re-read the private backup before activation. The snapshot contained one article, zero campaigns and publishing version 1. Its SHA-256 was `817c865b19beabddf2a3080f85138a4a15a5c72b369bc215f3d76ea2081f6141`. After activation, the live Studio, authenticated PostgreSQL catalogue, public article and table, and private recovery object passed checks. The staging verification removed its test records and cleared the 100 generated media keys.

[Windows release run 48074498521](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/48074498521) passed the Chromium fixture suite, Firefox, Windows Edge, Windows installation and release publication. The downloaded unsigned preview installer was 121,673,383 bytes. Its SHA-256 matched the release checksum, `3aa615c7b3fe531fe0d8d22a49faef35d671f2922ede8cd2420cec3652a49866`.

## Reconciled release, 12 December 2026 IST

Run 49009023090 passed all 53 tests with zero skips. All 130 hosted mobile detail projections matched the generated objects. Open and archive pagination matched the production ID sets separately.

[Release verification and outstanding gates](docs/PRODUCTION_READINESS.md)
