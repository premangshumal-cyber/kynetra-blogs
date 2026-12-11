# Disaster recovery

The production database was isolated at LSN 0/2724B68. A logical export sealed all 22 application tables and their catalogue with an OpenPGP recipient. The archive and separate recovery identity are in the owner's private files. Both are under the same account's access controls. A full account compromise can expose both. Neither belongs in Git or a public deployment.

An empty local PostgreSQL-compatible database restored 1,158 rows. SHA-256 matched for the ordered JSONB rows of every table. Column definitions, 36 index definitions, 40 constraints and four sequence states were checked. The archive also includes three public PDF originals verified against their filename hashes. A separate encrypted archive covers the private production and recovery object namespaces. Provider-level roles, deployment secrets and registrar account settings are outside the database archive.

To rehearse, extract the database directory to a restricted volume. Import the separate recovery identity into a private GPG keyring. Use the checked-out repository and run npm ci, then node scripts/restore-logical.mjs PATH/TO/database NEW_LOCAL_DIRECTORY. The destination must be new. The verifier never connects to a live database. Read and verify the public media hashes independently.

The second independent archive contains 17 objects totalling 27,112,893 original bytes under the production and recovery prefixes. Its 26,189,587-byte encrypted packet has SHA-256 252b2a2c7394a734d341aa41efc64f5343925fcdff1591822303a886a5118407. The backup job compared pre/post inventories, read the ciphertext back from the recovery database, decrypted it in isolation and verified each digest. An independent download then decrypted with the owner's persistent key, compared every digest and restored all 17 objects to a new local directory. The temporary database login was disabled after verification.

Restore the owner’s saved packet directly with node scripts/restore-objects.mjs ENCRYPTED_PACKET RECOVERY_KEY NEW_LOCAL_DIRECTORY. This path needs no provider connection. The public website cannot serve the backup. Future captures must produce a new independently verified recovery point before cutover.

The repository also includes scripts/disaster-recovery.mjs for a native pg_dump plus private Vercel Blob capture and a clean pg_restore drill. These require an appropriately scoped backup runtime and a separate empty destination store. A successful local logical restore does not verify native roles, grants, private object bytes or a full PostgreSQL 17 production recovery.

Preserve the original Vercel deployment and DNS records through cutover. Use the previous successful static deployment if a new release is incomplete. Freeze publication and reconcile media inventories before requesting any production migration or destructive restoration.
