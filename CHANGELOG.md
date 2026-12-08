# Changelog

Active development covers Kynetra Academic & Careers, browser-based Kynetra Studio and Kynetra Core. Earlier release records below describe their original scope.

## 0.3 publishing workspace

- Verified recovery copy of the original private content. Added backup integrity tools, an opt-in PostgreSQL store and a transactional migration rehearsal.
- Introduced server-rendered Kynetra article and archive pages, canonical article links, a sitemap, RSS, responsive typography, cover images, a reading outline, native printing and colour themes.
- Replaced the previous editor with ProseMirror, a ribbon, local recovery, workspace tabs, document preview, responsive tables, image editing and LaTeX input.
- Moved Word conversion to a bounded, local Open XML worker. Attached images are separate objects. Responsive content and an author-supplied original-layout PDF can coexist.
- Added article scheduling, archive, trash, duplication, optimistic conflict handling, database-backed revision history, redirects, named users, validated theme publishing, and aggregate activity reports.
- Updated Windows packaging, artwork, window and menu behaviour, installer checksums and CI install/launch/uninstall checks.

## Existing production baseline

c86d7e9 added imported-title handling, heading styles, save validation and unsaved export. The older published content and its private legacy key are retained for recovery.

The release also preserves combined row/column spans during Word import. Large legacy saves now use the strong storage validator. PostgreSQL retains article, campaign and theme documents as JSON objects across real client connections. Production migration verifies an immutable backup and uses a conditional write to protect concurrent editorial changes.
