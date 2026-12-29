# Explore More preview

Base 417e61a, Vercel main READY at inventory. Open work #22, #23, #25, #30 and #32 remains separate. Reader SSR routes use the existing frame, /brand-palette, existing category URLs and keyword search. Single mobile menu link retains the existing Explore search shortcut. No change to the release builder for search or its data. The feature adds no new service or billable API. Check existing hosting bandwidth quotas before release.

## Reference inventory and implementation matrix

Free workflows reviewed 29 December 2026. References are for task scope only. No external editors, code, remote conversion or uploads. Routes below are relative to /explore/. C/F/W denotes Chromium, Firefox and WebKit desktop smoke coverage of the route, not every option. Edge and device testing remain release gates.

|Reference and capability|Route and free implementation|Evidence and limits|
|---|---|---|
|[Pi7 directory](https://pi7.org/) image, PDF, bulk, audio, GIF, Base64, collage|Hub, searchable groups, Join|C/F/W. Audio, GIF and Base64 deferred. Use local Audacity or GIMP for media.|
|[Pi7 image](https://image.pi7.org/) target KB, format conversion, signature, photo, overlays, effects, join, split|resize, signature, passport, crop, join, split. Canvas JPEG, static WebP, PNG, ZIP|C/F/W. Checks actual bytes. Shared settings. No file padding or AI reconstruction. No exam-specific claims. HEIC, AVIF, ICO, GIF and SVG intentionally unavailable. Export to PNG locally first.|
|[Pi7 dimensions](https://image.pi7.org/resize-image) physical sizes, percent, DPI|resize, passport. Physical units converted at requested density. JPEG JFIF metadata only.|C/F/W 300 DPI output, no source DPI inspector. Printer scaling still applies.|
|[ImageResizer](https://imageresizer.com/) resize, conversion, enlarging, colour, flip and rotate|resize, crop. Sample preview by click, transform at export. Preserve aspect ratio with cover or contain.|C/F/W default path. Browser filter support varies. No saved user presets.|
|[Bulk](https://imageresizer.com/bulk-resize) multi-file controls and archive|resize, shared settings, individual results and ZIP|C/F/W. Use separate runs for per-file settings.|
|[Crop](https://imageresizer.com/crop-image) ratios, drag and manual controls|crop, pointer and numeric inputs, circle mask|C/F/W default crop. Manual touch and assistive technology sign-off pending.|
|[Pi7 PDF](https://pdf.pi7.org/) picture conversion, PDF export, page operations, combining documents|images-pdf, merge, extract, pdf-images. Enter pages such as 3,1-2 to omit or reorder. Rotate per source. Image page settings only.|C/F/W. Rebuilding pages can break forms, bookmarks, signatures and internal links. Crop only changes visible bounds.|
|PDF editing, fill, signatures, numbers, watermark|mark, named simple text fields, Latin text, image stamp, numbers, first page preview|C/F/W numbering. No certificate signing, password removal, secure redaction, complex forms or freehand annotation. Use original issuer software for signed files.|
|[PDF sizing](https://pdf.pi7.org/resize-pdf) file-size ceiling and quality|compress, preserve original when repacking is larger. Optional explicit lossy conversion at user-selected resolution and quality.|C/F/W. Reports overshoot. No automatic rasterization. Try lower scale manually.|
|OCR, cutouts, converters, PDF security, contrast, html capture, office round trips|Not linked. Offline OCRmyPDF, GIMP, LibreOffice export and trusted desktop PDF software are alternatives.|Language packs, segmentation weights, font fidelity, safe key handling and native rendering need separate review. No paid fallback.|

## Verification and limits

Run npm ci, npm run build and npm test. Run node scripts/explore-check.mjs with ENGINE=chromium, firefox or webkit. CHROMIUM_PATH optionally selects a local browser. Fixtures are generated in memory. Run existing workflow-check and notification-check. Brand comparison captures the additional navigation separately before comparing pre-existing DOM and pixels. Review the untouched screenshots too. Runtime script size on home remains 13,964 bytes, narrow-screen portal goes from 24,562 to 24,598 bytes before transfer compression. No utility engines on the catalogue or homepage. Illustrative warm local Chromium run with 320 by 480 PNG and two-page PDF, selection through result, was 188 ms for crop and 538 ms for mixed merge. This is not a device benchmark.

No remote file transport. Inputs stay in transient browser memory. Browser may fetch same-origin code, fonts and PDF resources. Size limits and worker deadline reduce risk but cannot guarantee a hard memory ceiling for malicious PDF streams. Keep use to trusted documents. Before public release review hostile fixtures, sandbox isolation, screen readers, EXIF orientation, real devices and font coverage. Worker cancellation terminates dedicated jobs. ZIP and PDF rendering may finish internally after cancellation, stale results are discarded. Dependencies use the lockfile. pdf-lib 1.17.1 (MIT), PDF.js (Apache-2.0), zip.js (BSD-3-Clause), licence texts at /tool-licenses.txt. npm audit --omit dev reported no advisories at local check.

## Paper storage and rollout

Off by default. No table, configuration or records created on any remote database. Public empty state stays noindex. Supporting pages in Studio loads an administrator-only editor. Only after explicit approval, apply db/pyq.sql to a disposable branch and set KYNETRA_PYQ=1 there. Have an administrator verify each HTTPS source, rights and metadata manually. Public links only. Before production enablement add pagination for large inventories, exam deduplication, backup/restore coverage and sitemap inclusion for populated PYQ. Archive with revision checks. Disable the flag for rollback without removing rows.

Keep draft until checks, preview and outstanding privacy and accessibility gates pass. Confirm main has not moved, verify protected preview against its exact SHA, inspect both palettes and mobile desktop mode. Production requires separate approval. Preserve the previous Vercel production deployment for rollback. Verify /, /search, /studio, /explore/, sitemap, a notice and the public API after any future promotion. No DNS change or migration is required for tools.
