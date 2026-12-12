# Deployment and recovery

Production project: premangshu/kynetra-blogs. The apex is kynetra.in and www redirects there. Keep existing Vercel aliases, BigRock DNS and mail records. The source baseline is c86d7e9. Retain that deployment for rollback.

## Capture the original store

Run `node scripts/backup.mjs capture /private/path/outside-repo` in a trusted environment with the existing Blob credential injected by the platform. This reads the private source and creates both an exact raw copy and a portable checksummed content envelope. Independently run `node scripts/backup.mjs verify <file.backup.json>`. Store backups privately. The envelope covers the legacy inline images. Separate assets and database revisions require their own backup.

## Hosting and cost

Vercel restricts Hobby to personal non-commercial use. Keep paid campaigns and ad networks inactive on Hobby. Vercel Functions have a 4.5 MB ordinary request-body limit. Blob pricing lists 1 GB-month of Hobby storage. Four 200 MB originals plus extracted media and backups can consume most of it. Review the account usage page before enabling retention. Never store the eight fixture sizes in production for a test.

Vercel Pro is advertised from US$20/month plus additional usage. A Neon Free database is a possible isolated PostgreSQL target, subject to the provider's compute and storage caps. No paid service is provisioned by this branch.

Sources: https://vercel.com/docs/plans/hobby · https://vercel.com/pricing · https://vercel.com/docs/vercel-blob/server-upload · https://vercel.com/docs/vercel-blob/usage-and-pricing · https://neon.com/pricing

## PostgreSQL cutover

Use separate database branches for staging and production. Apply db/schema.sql and run node scripts/migrate.mjs against the verified backup into an empty database. The transaction compares all source records and version before committing. The application chooses PostgreSQL when DATABASE_URL is present. Preserve the raw recovery Blob and exact legacy deployment. Between source capture and production promotion, suspend editorial writes or explicitly compare versions again. If a newer write appears, take another snapshot and repeat in a fresh branch. Setting a connection string on production before migration would make the existing journal appear empty.

Database credentials belong in sensitive Vercel environment variables. Use a TLS pooled connection for the application. Supply the unpooled recovery connection privately to pg_dump/pg_restore. A rollback after PostgreSQL receives new writes requires exporting/reconciling them first. Changing backends alone does not copy edits backwards.

## Full backup and isolated recovery

With writes paused, run node scripts/disaster-recovery.mjs capture /private/backup-dir. This requires pg_dump, a read-capable database connection and access to the private object store. It writes a PostgreSQL custom-format dump, streams private content objects, records SHA-256 hashes and verifies them from disk. Protect the backup with private filesystem permissions and encryption at rest. Run the verify subcommand independently. For restore, inject a fresh empty database and separate private store, then run the restore subcommand. The procedure verifies object bytes, rejects unrelated destination objects and uses pg_restore in a transaction. Reopen draft and published articles, media, campaigns, users, themes and history in the isolated application. A production disaster recovery drill remains an explicit gate.

## Hosting budget

The published Neon Free plan offers 1 GB database storage, 100 CU-hours per month and 5 GB egress per project. Vercel Pro starts at US$20/month plus usage. Actual provider account allowances and regional overages must be checked at cutover. Database backups require independent storage capacity.

## Production activation with concurrent editors

The production-only sensitive variable `KYNETRA_CANDIDATE_DATABASE_URL` identifies the separate production database. For an intentional cutover preparation, set `KYNETRA_PREPARE_COMMIT` to the exact main commit SHA and deploy that marker-aware commit. Ordinary releases skip both cutover operations. Its build reads the existing private object and verifies an immutable recovery copy and the complete PostgreSQL records. The application continues to read and write the legacy store during this first deployment. Check the custom domain, its existing article and its Studio before activation.

After checking the first marker-aware production deployment, set the production variable `KYNETRA_ACTIVATE_COMMIT` to its exact 40-character main commit SHA and redeploy that commit. The build runs the activation and checks the live domain using the existing owner credential. Future commits ignore this one-commit activation request. The final conditional write attaches the verified source checksum to the old private object. An intervening save invalidates that write. If the database differs from the latest source, activation stops and the original store continues serving edits. Investigate the newer content and prepare a fresh candidate before retrying.

Marker-aware deployments verify the corresponding database identity before serving PostgreSQL. Old in-flight Studio saves encounter a version conflict and can be retried. Use a marker-aware deployment for rollback after activation. Reverting to a pre-migration binary or removing the marker after new edits requires reconciling those edits first. The private recovery object contains the original source bytes.

## Reconciled release, 12 December 2026 IST

The 130-notice candidate is hosted in isolated Cloudflare Pages. Production still serves Vercel main. The readiness report contains the release prerequisites, rollback target and checks.

[Release verification and outstanding gates](docs/PRODUCTION_READINESS.md)
