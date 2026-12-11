# Disaster recovery

The production database was isolated at LSN 0/2724B68. A logical export sealed all 22 application tables and their catalogue with an OpenPGP recipient. The archive and separate recovery identity are in the owner's private files. Both are under the same account's access controls. A full account compromise can expose both. Neither belongs in Git or a public deployment.

An empty local PostgreSQL-compatible database restored 1,158 rows. SHA-256 matched for the ordered JSONB rows of every table. Column definitions, 36 index definitions, 40 constraints and four sequence states were checked. The archive also includes three public PDF originals verified against their filename hashes. The provider-level roles, entire private Blob namespace, DNS configuration and Vercel project secrets are outside that archive.

To rehearse, extract the database directory to a restricted volume. Import the separate recovery identity into a private GPG keyring. Use the checked-out repository and run npm ci, then node scripts/restore-logical.mjs PATH/TO/database NEW_LOCAL_DIRECTORY. The destination must be new. The verifier never connects to a live database. Read and verify the public media hashes independently.

The repository also includes scripts/disaster-recovery.mjs for a native pg_dump plus private Vercel Blob capture and a clean pg_restore drill. These require an appropriately scoped backup runtime and a separate empty destination store. A successful local logical restore does not verify native roles, grants, private object bytes or a full PostgreSQL 17 production recovery.

Preserve the original Vercel deployment and DNS records through cutover. Use the previous successful static deployment if a new release is incomplete. Freeze publication and reconcile media inventories before requesting any production migration or destructive restoration.
