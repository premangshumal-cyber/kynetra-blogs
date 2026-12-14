# Kynetra Studio · Contact Inbox

[Desktop](desktop.webp) · [Mobile list](mobile.webp) · [Conversation](conversation.webp) · [Dark theme](dark.webp) · [Composer](composer.webp) · [Email](email.webp) · [Mobile preview](preview-mobile.webp)

Screenshots show fictional enquiries in an isolated database. No real person was contacted. Only the text brief was attached. The original Studio source supplied the visual baseline.

## Working with enquiries

On a configured installation, choose Contact inbox as an administrator. Active excludes resolved, spam and trash. All includes every record. The unread badge updates on inbox load or refresh. Mark read explicitly through More actions. Selecting a message alone keeps its status. Read and workflow labels share one status. Selection covers up to 25 visible records and bulk changes require confirmation. The original category remains in the submitted document. The reference combines the IST receipt year and original UUID without truncation.

Replies and forwards share one private draft per operator and enquiry. A draft is recoverable after the saved indicator appears. Wait for that confirmation before leaving. Closing before the 500 ms debounce, storage failure, competing sessions or deleting a draft can lose uncommitted work. A revision conflict refuses the stale write. Copy the work before refreshing to reconcile. Private notes must be submitted separately. They never enter a reply automatically.

Choose a template, insert it, replace outstanding fields and preview. The correction-completed template requires confirmation. Use Email templates to edit, duplicate, disable or reset responses and configure suggestions, signatures and the extra footer. Changes create versioned settings. The previous versions are retained in the database without a restore UI. Team signatures are applied unless a custom signature is supplied.

## Delivery boundary

The primary mailbox and domain were checked in Zoho Mail Free on 15 December 2026. The integration preview has the verified sender setting. Incoming and outgoing webmail were enabled and a branded self-test reached the mailbox. POP, IMAP and ActiveSync were off. No API entitlement follows from webmail access.

1. Select Reply via Mail and type only the answer. Preview it. Select Copy reply & open Zoho. Paste into the body first because the next copy replaces the clipboard. Copy the recipient and subject separately. Alternatively use the system mail app for plain text or download a local MIME draft for a compatible client.
2. Check sender, recipients, links, category-specific disclaimer and attachments. Choose the verified Zoho identity yourself. The optional server setting KYNETRA_VERIFIED_SENDERS accepts a comma-separated list of previously verified kynetra.in mailboxes. It is a display allowlist. It cannot verify ownership or enforce the sender used in another application.
3. Only the MIME file can include the selected attachment. Other handoffs require attaching it again. Bcc must be added privately in the sending application when exporting MIME. Files are never persisted with a draft. Keep downloaded copies private.
4. Send in the external mail client. If sending fails, retain the draft and check Sent Mail before retrying. After confirming actual sending there, use Record manual reply or Record and resolve. These actions record the administrator’s assertion. A mail app launch or clipboard action never changes delivery state.

## Optional direct replies

Direct submission is off unless the deployment explicitly selects the matching environment and has all credentials. Obtain provider approval for human-initiated replies under the actual plan first. Use [Zoho Mail message creation](https://www.zoho.com/mail/help/api/post-send-an-email.html) with ZohoMail.messages.CREATE, India data center and a dedicated server OAuth grant. A webmail session cannot authorize the app. Do not put tokens in chat, tickets, logs, client variables or version control.

Use deployment secrets for KYNETRA_ZOHO_CLIENT_ID, KYNETRA_ZOHO_CLIENT_SECRET, KYNETRA_ZOHO_REFRESH_TOKEN and KYNETRA_ZOHO_ACCOUNT_ID. Use a single confirmed address in KYNETRA_VERIFIED_SENDERS. Keep preview and production grants independent. Preview accepts only KYNETRA_ZOHO_MODE=self-test and a recipient equal to the configured test mailbox. Production accepts only live mode after release approval. Disable the mode and redeploy to stop direct submissions. Revoke the dedicated provider grant if needed.

The server checks the saved revision, administrator, sender, original recipient and enquiry version. The transport supports one recipient and HTML only. Use the manual flow for MIME alternatives, attached files, forwards, Cc and Bcc. The application allows ten attempts per hour across the mailbox. No provider operation is retried automatically. Provider acceptance records the returned ID, without claiming delivery. Unknown outcomes stay locked until an administrator checks Zoho Sent and records a review. For an interrupted request, wait 15 minutes and reload before reviewing. Record an already-sent message manually. Never retry until the original outcome is established. Incoming synchronization remains unavailable. Match the enquiry reference manually and reopen the thread as needed.

## Historical verification

The build passed and the Node suite passed 64 of 64 with the loopback PostgreSQL wire test enabled. The inbox Chromium script passed search, keyboard focus, private notes, refresh recovery, clipboard export, .eml download, correction confirmation, template duplication, rapid repeated manual recording, resolution, reopening, trash and restore. No document overflow was measured at 320, 360, 390, 412, 768, 1024, 1280, 1440 and 1920 px. One local run measured 207 ms from filling search until the filtered list and 66 ms for the keyboard focus check. These samples cannot establish production latency. Native mail clients, actual provider delivery, hosted authentication and durable storage in hosted environments remain unverified.

Existing Chromium checks passed notification publication, archive, PDF upload and extraction, campaign, contact form, SEO and snapshots. The separate Studio draft recovery and double-submit test also passed. Run after npm ci and npm run build with CHROMIUM_PATH pointing to Chromium. Supply KYNETRA_TEST_PG_PORT only for a disposable local test database.

~~~sh
node --test --test-concurrency=2
node scripts/inbox-check.mjs
node scripts/workflow-check.mjs
node scripts/notification-check.mjs
node scripts/studio-recovery.mjs
~~~

## Security and rollback

The management endpoint checks administrator identity before handling mailbox actions and sets no-store. Tests denied all five new actions to anonymous users, checked safe HTML rendering, rejected injected MIME headers and invalid attachment signatures, verified stale draft and bulk rollback behavior and confirmed the old deletion action cannot remove enquiries. File type and size checks are not malware scanning. MIME, clipboard contents and external app drafts contain private material. Only hand off to an authorized mail client. Template text is escaped with a small formatting allowlist. Studio displays incoming messages as text. Changes use row locks and revision checks. Shared administrator-token sessions share draft ownership and attribution. Use named administrator accounts for individual accountability.

The code branch feature/studio-contact-inbox-email starts from 4e1f92ee71def9336f2ab2f2df1643290cafd898 on the performance branch. [Draft PR 25](https://github.com/premangshumal-cyber/kynetra-blogs/pull/25) is stacked on PR 24. The implementation commit b13c29deb6064153b73f90dfb89c1f737b9ed648 built on Vercel as dpl_HMjenzRawjxW1HEUFWomudL8Y2hR. The [Studio preview](https://kynetra-blogs-86wb218da-premangshu.vercel.app/studio) returned HTTP 200 with the composer, templates and export controls. No dedicated preview database binding was found for this branch. Treat the hosted page as a shell check. Do not submit real enquiries or credentials there.

Before release, use a dedicated isolated database and apply only [the additive mail table](../../db/studio-mail.sql) to an existing schema. Test synthetic records, retention, backups of both enquiries and studio_mail, administrator identity and recovery before considering a production deployment. No production migration was run. Avoid promoting unrelated infrastructure commits. Record the current good deployment immediately before release. To roll back, restore that deployment, retain the new table and desk metadata, and verify the public contact form and admin access. Do not use legacy permanent-delete controls or drop the table. The preview can simply be retired while production remains unchanged.
