# Kynetra guide for authors and administrators

## Open Studio

Visit /studio or launch Kynetra Studio on Windows. The installed application connects to the configured Kynetra journal. Use the owner credential in the administrator form. On database-backed deployments you can also sign in using a named account. Keep the token in a password manager. For a first desktop launch use an internet connection so the application shell can be cached.

## Write, import and publish

1. Select **New article**. Type the title and body or select **Import Word** and choose a DOCX. Imported headings, tables, images and scientific text remain editable. Read the import report and inspect the rendered result.
2. Under **Publication details**, set the section, summary, author, descriptive image text, URL, tags and search metadata. **Keep private Word source** retains the original when selected before import. Attach an original-layout PDF exported from Word when the source page geometry matters.
3. Use the ribbon to apply headings and emphasis, insert a table or equation, format the selected image, or edit rows and columns. The View ribbon offers desktop, tablet and mobile preview widths.
4. Choose **Save draft**, **Publish** or set a date and choose **Schedule**. Publication times entered in the local timezone are stored in UTC. An article becomes public on the first reader request after the scheduled time.
5. Check the actual public article URL. Use **Save draft** to withdraw it, **Archive** to remove it from active circulation, or **Move to trash** for recoverable removal. Reopen a trashed article and save it as a draft to recover it. Permanent deletion requires a second confirmation.
6. On PostgreSQL, **History** restores a chosen earlier revision into a draft. **Duplicate** creates an independent local copy with a new URL. Set a different slug before publishing it.

## Local work and conflicts

Open **Local drafts** to resume editing on your own device. Drafts and extracted media use IndexedDB and depend on available browser storage. Clearing site data removes them. Interrupted document imports can restart from the retained source job. During cloud transfer, **Pause upload** preserves acknowledged parts for large objects. Save again to resume. The source must still be available in the same browser profile. If cloud content changed, Studio retains your local edit. Duplicate it to compare and merge deliberately. Ctrl+S saves and Ctrl+K opens the command palette. Local drafts are accessible to the device's unlocked OS user.

## Advertising

Open **Advertisements**, choose **New campaign**, enter the title and HTTPS destination and select a placement. A raster banner is optional. Choose local start and expiry times, enable the campaign and save it. Open a matching public page and check the placement at mobile and desktop widths. Disable the campaign and reload the public page to verify removal. Use internal promotions for a personal Hobby site. AdSense, Ad Manager and revenue imports require further integration and verified commercial hosting.

## Database-backed administration

Administrators can create author, editor and administrator accounts in **Users**, disable access and revoke named sessions. **Website designer** controls site accent, paper colour, article typography, width, homepage sections and article contents. Save drafts separately from publishing. Previous published themes can be loaded, reviewed and published again. Use **Analytics** to select a date range and export observed views, visible ad impressions and clicks. Enable counting explicitly in Website designer. Counts use UTC days and carry stable record IDs. Automated traffic can affect these totals.

## Backup and recovery

**Backups → Download content backup** exports saved articles and campaigns. Verification checks the digest before exposing selective recovery. Recovering a record opens an independent local draft, so you can review its slug and attachments. Separately stored media, named accounts, appearance history and revisions require a full backup. The scripts and administrator procedure are in DEPLOYMENT.md.

## Windows installation

Download the installer and SHA256SUMS.txt from the same GitHub release. Compare its SHA-256 with PowerShell Get-FileHash, launch the setup program, choose a destination and open Kynetra Studio from Start. The installer is unsigned. Installed Apps provides the uninstaller.
