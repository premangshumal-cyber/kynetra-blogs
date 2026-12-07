# Security report

The public reader selects only published records or scheduled records whose publication time has arrived. Private media are read through an authorising route. Users upload to a single server-authorised object path using a short-lived token with size and MIME restrictions. Studio computes SHA-256 and the server reads the completed immutable object to verify its signature and digest before delivery. The application never places a storage credential in public markup or the installer.

Named accounts require PostgreSQL. Passwords use scrypt with an independent random salt per account. The database stores hashes of random session secrets. Cookies are Secure, HttpOnly and SameSite=Strict, expire after eight hours, and are revoked at logout and when an account is disabled. Writes require a matching origin or the legacy bearer credential. Database-backed sign-in limits attempts per address bucket. The emergency owner token remains available in environments where it is configured. Its cookie can be revoked everywhere by rotating the owner token.

Authors can read their own records, upload media and save unpublished drafts. Editors can edit, schedule and publish articles. Administrators additionally manage campaigns, reports, themes and accounts. Server checks enforce these restrictions independently of which controls Studio displays. SQL parameters carry record data. HTML styles, URLs and markup are allowlisted. LaTeX uses untrusted mode and expansion limits. Open XML processing limits depth, nodes, package parts and expanded bytes. Legacy private state is isolated from preview writes with a branch-specific prefix.

Electron enables sandboxing and context isolation, disables Node integration, restricts Studio navigation and opens only the known journal origin externally. It supplies no privileged renderer IPC. Installer signing, an independent source review, external penetration testing, account recovery and two-factor authentication remain open.

## Operational boundaries

Local drafts and imported files live in the browser or Windows profile. The local workspace is designed for a dedicated OS account. Anyone with access to that unlocked profile can use its offline drafts. The server lock signs out of the cloud. Use separate Windows accounts on shared devices. Backups contain unpublished content and, for full database dumps, authentication records. Encrypt and restrict access to external backup destinations.

For a suspected credential leak, rotate the affected credential in its provider, redeploy affected environments, disable affected named accounts, review publishing activity and verify stored objects against a trusted backup. Share security findings privately with the repository owner. Include the affected version and a non-sensitive description.
