# Kynetra

Kynetra is an independent publishing platform for a public journal and a Windows editing workspace. The server-rendered reader, Studio and the desktop application share the same publishing API. The live journal stores articles and campaigns in PostgreSQL. Private Blob storage serves media and holds the verified pre-migration recovery copy.

- [Public journal](https://kynetra.in)
- [Kynetra Studio](https://kynetra.in/studio)
- [Windows x64 installer](https://github.com/premangshumal-cyber/kynetra-blogs/releases/download/studio-preview-88674dab/Kynetra-Studio-Setup.exe) · [SHA-256 checksum](https://github.com/premangshumal-cyber/kynetra-blogs/releases/download/studio-preview-88674dab/SHA256SUMS.txt)

Install Node.js 22, run `npm ci`, then `npm run build` and `npm test`. The build produces the static Studio bundle, independent import worker, fonts and server-side HTML sanitiser. Use Vercel's Node runtime for the API routes. Studio at /studio needs its configured content backend. Tests use isolated storage. The Electron project has its own lockfile. On Windows run `npm ci` and `npm run build` inside studio/.

| Guide | Contents |
|---|---|
| [User and administrator guide](USER_GUIDE.md) | Article lifecycle, offline editing, advertisements, design, reporting and installation |
| [Architecture](ARCHITECTURE.md) | Database, object storage, public rendering and desktop boundaries |
| [Word import](WORD_IMPORT.md) | Supported formatting, original-layout PDFs and large-file limits |
| [Deployment and recovery](DEPLOYMENT.md) | Private backups, migrations, restore and hosting costs |
| [Testing report](TESTING.md) | Browser workflow, fixture sizes, timings and Windows runner checks |
| [Security](SECURITY.md) | Authorisation, upload handling, sessions and operational limits |
| [Feature tracker](FEATURE_TRACKER.md) | Status, acceptance criteria, evidence and remaining work |
| [Roadmap](ROADMAP.md) | Release phases and dependencies |
| [Decisions](DECISIONS.md) | Architecture and release decisions |
| [Changelog](CHANGELOG.md) | Changes since the previous release |

The Windows installer is unsigned. See the release-specific checksums. Production readiness is tracked by capability and environment.
