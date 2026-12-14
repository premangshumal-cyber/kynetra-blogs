# Disaster recovery

> **[14 December 2026 review](docs/RELEASE_REVIEW_20261214.md)** · The independent encrypted post-correction backup restored 22 tables and 1,236 rows to isolated PGlite. Repeat capture and restoration at the actual cutover. Retain both media packets separately.

The production database was isolated at LSN 0/2724B68. A logical export sealed all 22 application tables and their catalogue with an OpenPGP recipient. The archive and separate recovery identity are in the owner's private files. Both are under the same account's access controls. A full account compromise can expose both. Neither belongs in Git or a public deployment.

An empty local PostgreSQL-compatible database restored 1,158 rows. SHA-256 matched for the ordered JSONB rows of every table. Column definitions, 36 index definitions, 40 constraints and four sequence states were checked. The archive also includes three public PDF originals verified against their filename hashes. A separate encrypted archive covers the private production and recovery object namespaces. Provider-level roles, deployment secrets and registrar account settings are outside the database archive.

To rehearse, extract the database directory to a restricted volume. Import the separate recovery identity into a private GPG keyring. Use the checked-out repository and run npm ci, then node scripts/restore-logical.mjs PATH/TO/database NEW_LOCAL_DIRECTORY. The destination must be new. The verifier never connects to a live database. Read and verify the public media hashes independently.

The second independent archive contains 17 objects totalling 27,112,893 original bytes under the production and recovery prefixes. Its 26,189,587-byte encrypted packet has SHA-256 252b2a2c7394a734d341aa41efc64f5343925fcdff1591822303a886a5118407. The backup job compared pre/post inventories, read the ciphertext back from the recovery database, decrypted it in isolation and verified each digest. An independent download then decrypted with the owner's persistent key, compared every digest and restored all 17 objects to a new local directory. The temporary database login was disabled after verification.

Restore the owner’s saved packet directly with node scripts/restore-objects.mjs ENCRYPTED_PACKET RECOVERY_KEY NEW_LOCAL_DIRECTORY. This path needs no provider connection. The public website cannot serve the backup. Future captures must produce a new independently verified recovery point before cutover.

The repository also includes scripts/disaster-recovery.mjs for a native pg_dump plus private Vercel Blob capture and a clean pg_restore drill. These require an appropriately scoped backup runtime and a separate empty destination store. The logical restore covered application data and catalogue objects. Native cluster roles, grants and an actual full-cluster PostgreSQL 17 failover remain unverified. The independent object restore above covered the private Blob bytes.

Preserve the original Vercel deployment and DNS records through cutover. Use the previous successful static deployment if a new release is incomplete. Freeze publication and reconcile media inventories before requesting any production migration or destructive restoration.

The separate encrypted infrastructure inventory records provider project and branch identifiers, runtime flags, binding names, production rollback deployment, observed DNS answers and the staged release descriptor. The owner's key decrypted this third archive and all four file checksums matched on extraction. Its SHA-256 is a074bd6b53da66e777dc2cb2712de9ce3f67ab6a527ebfcfebf0714df9b5106f. Registrar-authoritative zone contents and secret values must be reconciled independently before a production migration.

A second restore used a new native PostgreSQL 17.12 instance bound to loopback. It decrypted the independently saved application packets with the owner's key and verified all 22 tables and 1,158 rows, per-table SHA-256, sequence states, columns, indexes and constraints. The destination had no existing application data or provider credentials.

## 12 December 2026 — production readiness audit

Historical encrypted recovery packet digest and restore evidence were re-read, not re-executed. The actual private archive and recovery identity are not available in this session. Fresh encrypted backup, full DNS exports and independent validation are still required; preserve the recovery clone and original deployment. Do not use mixed delegation as the desired rollback configuration; capture exact prior state and a reconciled known-good provider configuration separately.

[DNS audit evidence](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/48852948329) · [Integration PR #22](https://github.com/premangshumal-cyber/kynetra-blogs/pull/22)

## Reconciled release, 12 December 2026 IST

Restored an encrypted production logical backup of 1,236 rows in 22 tables and 17 private objects totalling 27,112,893 bytes. Rechecked live production table digests after the rehearsal. Ciphertext SHA-256 and restore scope are recorded in the linked evidence.

[Release verification and outstanding gates](docs/PRODUCTION_READINESS.md)


## 13 December 2026 IST · post-correction verification

The post-correction database restored 22 tables and 1,236 rows. A new encrypted media copy restored 17 objects and 27,112,893 bytes with the retained identity. Preserve the previous packet separately. See the [release review](docs/RELEASE_REVIEW_20261213.md).
