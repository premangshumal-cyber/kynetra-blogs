# Deployment and recovery

Production project: premangshu/kynetra-blogs. The apex is kynetra.in and www redirects there. Keep existing Vercel aliases, BigRock DNS and mail records. The source baseline is c86d7e9. Retain that deployment for rollback.

## Capture the original store

Run `node scripts/backup.mjs capture /private/path/outside-repo` in a trusted environment with the existing Blob credential injected by the platform. This reads the private source and creates both an exact raw copy and a portable checksummed content envelope. Independently run `node scripts/backup.mjs verify <file.backup.json>`. Store backups privately. The envelope covers the legacy inline images. Separate assets and database revisions require their own backup.

## Hosting and cost

Vercel restricts Hobby to personal non-commercial use. Keep paid campaigns and ad networks inactive on Hobby. Vercel Functions have a 4.5 MB ordinary request-body limit. Blob pricing lists 1 GB-month of Hobby storage. Four 200 MB originals plus extracted media and backups can consume most of it. Review the account usage page before enabling retention. Never store the eight fixture sizes in production for a test.

Vercel Pro is advertised from US$20/month plus additional usage. A Neon Free database is a possible isolated PostgreSQL target, subject to the provider's compute and storage caps. No paid service is provisioned by this branch.

Sources: https://vercel.com/docs/plans/hobby · https://vercel.com/pricing · https://vercel.com/docs/vercel-blob/server-upload · https://vercel.com/docs/vercel-blob/usage-and-pricing · https://neon.com/pricing
