# Public theme maintenance

The public entry point is `api/reader.js`. Category, subject, search, archive and notice routes render through `lib/portal.js`. Information pages, institutions, published legacy articles and errors render through `lib/support.js`. Both use `frame()` for the shared header, metadata, footer, script selection and stylesheet link. The production 404 uses this frame at build time. RSS and sitemap handlers return XML directly.

## Presentation

Use `assets/theme.css` for public templates. Its root variables define page and surface colours, text, borders, headings, shadows, focus and application urgency. Explicit light or dark mode overrides the system preference. Existing local Work Sans and Spectral files supply the reference’s Kynetra font aliases. Valid non-default appearance settings published through Studio can override public colours and article typography.

Use `lib/portal-components.js` for the reference icon sprite, hero, search form, category navigation, closing deadlines, exam filters and notice cards. Populate them from the existing portal queries. The card title links to the detail page. Its hit area covers the row, with independent controls for additional subjects. Subject counts, eligibility, ads, routing, pagination and classifications use their existing backend functions.

The shared wrapper includes its gutters inside the 1360px maximum. The desktop subject panel sticks below the header and its list scrolls independently. Search and launcher adapt at 1100px. At 900px the panel becomes a native collapsed disclosure, toggled on breakpoint transitions by the subject finder. At 640px cards and search use a single column. Print rules retain deadlines, notice text and information pages.

## Verification and release

Use Node 22 and run `npm ci`, `npm run build` and `npm test`. For the PostgreSQL wire test, use the disposable local service described in the build workflow and set `KYNETRA_TEST_PG_PORT`. Set `CHROMIUM_PATH` to a compatible browser and run `node scripts/notification-check.mjs` and `node scripts/workflow-check.mjs` for publishing, accessibility hooks, search, layout and Studio flows. Use the existing compatibility jobs for Firefox and Edge.

Inspect desktop and mobile layouts in both themes. Test real route status, notice links, missing PDFs, per-card subject buttons, keyboard focus, the subject list, enquiry validation, print layout and eligibility answers. Use local fixtures for write tests. Compare Lighthouse runs with the same viewport, sample data and throttling.

Create the rollback branch from the deployment currently assigned to kynetra.in. Merge the tested feature branch into main and verify the Vercel production alias, commit SHA, stylesheet, Studio shell and public data. Ordinary releases skip database cutover. Intentional preparation and activation follow DEPLOYMENT.md.

To roll back, restore the previously verified production deployment through Vercel’s Instant Rollback, verify kynetra.in and Studio, then revert the theme merge on main. Keep database and media configuration intact. Review the cutover guard before deploying a source revert of a commit that predates it.

## Studio brand theme

Website designer → Brand theme uses the existing versioned appearance document.
Absent or unknown brandTheme reads as blue. The theme-only controls update the
JSON key under the same row lock and preserve independent draft and live values.
Restore previous theme loads the last different palette from the most recent 30
history entries for preview. Publish theme confirms the change. The original full
design controls continue to publish the whole form. Red takes colour precedence
over custom accent and paper. Returning to Blue restores their previous behaviour.

Portal pages use the published value already selected by publicDirectory. Public
HTML caching remains bounded by the existing 60-second maximum. The static 404
and support pages use /brand-palette in the head, a CSS-only projection with
30-second Vercel cache and browser revalidation. Keep this path out of any long
edge caching rules. The worker uses network first and falls back to a saved
sheet. Offline pages reflect their last successful load. Light/dark choices stay
independent. Email, Studio chrome, app icons and original PDF files are separate.

For a new public view, use frame and the inherited colour tokens. Pass the live
brand as the last argument if already available. Retain semantic status colours.
The brand comparison workflow checks the base and proposed builds in one
runner against an isolated fixture. It records PNGs and DOM timings. Every sampled
element's geometry and computed paint signature must match. The only rounding
allowance is up to eight pixels within the left rounded corners of the subject
field, each differing by at most one level per channel. Review the job log and
artifacts for any differences. Run the full existing test suite before release.
