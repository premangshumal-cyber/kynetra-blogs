# Kynetra Academic & Careers guide for authors and administrators

## Open Studio

Open https://kynetra.in/studio in a browser. Sign in with a named account or the owner credential.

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

Administrators can create author, editor and administrator accounts in **Users**, change roles, disable or re-enable access and revoke named sessions. **Website designer** controls site accent, paper colour, article typography, width, homepage sections and article contents. Save drafts separately from publishing. Previous published themes can be loaded, reviewed and published again. Use **Analytics** to select a date range and export observed views, visible ad impressions and clicks. Enable counting explicitly in Website designer. Counts use UTC days and carry stable record IDs. Automated traffic can affect these totals.

## Backup and recovery

**Backups → Download content backup** exports saved articles and campaigns. Verification checks the digest before exposing selective recovery. Recovering a record opens an independent local draft, so you can review its slug and attachments. Separately stored media, named accounts, appearance history and revisions require a full backup. The scripts and administrator procedure are in DEPLOYMENT.md.

## Publish a notification

Open **Notifications** and choose **New notification**. Select PhD, project, central recruitment or state/UT recruitment. Add the official URL or PDF and write a description. Studio indexes up to 200,000 characters of selectable PDF text. An image-only or password-protected document can be attached with a manually entered description. Use the taxonomy controls to create subjects, institutions, qualifications and categories, then select the applicable terms.

Save as a draft, or choose **Publish**. A future publication time schedules the notice. All notification times use India time. Applications stay open through the closing date and then move automatically to the public archive. Select the checkboxes beside notifications to update application dates, publish now, archive or move several notices to drafts together. Leave a date blank to keep its existing value. For file-based imports, download the JSON template or export a results page, edit it and re-import. A stale revision rejects the entire batch. Authors can save their own drafts, editors can publish, and administrators can delete.

**Backups and recovery** creates private logical database snapshots and restores one in a transaction. Restore also saves the current database, revokes named sessions and keeps the environment’s cutover marker. Uploaded media remain in their original private object store. **Analytics → Check system health** displays database latency, record counts and scheduled publication count.
