# Kynetra release roadmap

Baseline audited 7 December 2026. GitHub main and the active Vercel production build both resolved to c86d7e98ac57dd58fdae9c6ba49f9ff24e0cfa77. The public site, Studio and public JSON endpoint returned 200. The www domain redirected to the apex. The public response included the article hello and an HTML table. The baseline suite passed six tests.

1. Preserve raw private state, verify its checksum, rehearse restoration and compare IDs, dates, article bodies and campaign configuration.
2. Introduce an opt-in transactional database, externally stored media, isolated previews and a reversible cutover.
3. Build the reader, desktop workspace, structured editor and local Word processing. Exercise representative documents at every requested size.
4. Complete publishing, advertising, theming, discovery, editorial roles, offline synchronisation and operations.
5. Verify preview, authenticated end-to-end workflows, browser matrix, data restoration and a Windows install before production promotion and release.

The feature tracker records evidence and remaining acceptance work. Production migrations and release tags are separate from preview development.

## Release evidence

The production rollout preserved the original published article and its table. Studio now uses PostgreSQL on the live domain. The 200 MiB hosted acceptance run used separate staging data. Chromium, Firefox, Windows Edge and the Windows installation checks passed. The feature tracker lists outstanding work, including a complete database-and-media restore rehearsal, offline conflict resolution and signed Windows distribution.
