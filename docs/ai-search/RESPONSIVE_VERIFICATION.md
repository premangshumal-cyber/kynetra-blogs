# Responsive verification

Before and after captures use the same 267 public notice fixtures in isolated Chromium, with the repository versions from 327bc69 and d55d22e. The 38-image archive contains 17 paired homepage widths and four additional search screens. No studio account or personal form data is shown.

| Layout | Tested widths in CSS pixels |
| --- | --- |
| Mobile | 320, 360, 375, 390, 412, 430, 600, 767 |
| Desktop | 768, 900, 980, 1024, 1280, 1366, 1440, 1536, 1920 |

The discovery browser script verifies five accessible links on every width and submits a representative example on each. It checks one query request per submission, no example search on load, the value in the restored input, mobile navigation, absence of mobile module requests on desktop and horizontal overflow after submission. The narrow layout uses a scrollable rail. A CSS adjustment restored the campus illustration above the search label. The card’s stretched link initially blocked its PDF disclosure. A separate stacking rule fixed that defect. The test opens the disclosure at 390 and 1366 pixels and verifies the query page stays open.

During an intentionally held request, a filter sheet was opened at 390 pixels. At 980 pixels the sheet and mobile navigation disappeared, the query survived and the search completed. Returning to 390 restored one filter button and a working bookmark. The existing Chromium suite also passed checks for progressive navigation, keyboard controls, offline history, PDF handling, header/footer and no-JavaScript fallback.

These are viewport tests and simulated colours. Physical Android and iOS desktop-mode switching, screen readers and all in-flight pagination and bookmark races remain unverified. No production traffic was generated for a load test.

## 15 December follow-up

A 450 ms delay on the conditional bundle exposed a full desktop form, categories and sidebar before mobile mount. At 390 px the header shrank from 102 to 69 px and the hero from 568 to 269 px. Reserve those dimensions before mount, keep the existing mobile module and release the fallback controls on failure. The 768 px breakpoint, original GET links, bookmarks and mobile cleanup remain intact.

| Width | Baseline CLS | Revised CLS |
| --- | ---: | ---: |
| 320 | 0.962 | 0.037 |
| 390 | 0.955 | 0.021 |
| 600 | 0.943 | 0.012 |
| 767 | 0.943 | 0.001 |
| 1366 | 0 | 0 |

Local Chromium, one run per width, ten synthetic PhD notices, 850 px height, LayoutShift observer. The browser script now exercises 20 widths including 414, 480 and 820. It cycles through all five examples on both layouts, compares ordered result URLs, checks PhD defaults and tests disabled JS, an unavailable mobile module and a failed site script. No physical device or field INP measurement.
