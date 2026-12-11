# Visual regression report

The same restored content rendered through the original branch checkout and the static release. Playwright compared viewport PNGs at 1280 × 800 and 390 × 844 in Chromium with both color schemes. The browser waited for fonts, disabled animation during capture and blocked external requests and writes. The SHA-256 of each PNG matched in all 92 pairs.

The 23 routes covered home, notifications, search, archive, seven category listings, the category directory, one institution, one detail, one subject and eight information or policy pages. The test checks the visible viewport. It does not exhaustively exercise every notice or interaction.

The separate production capture attempt produced 47 PNGs. Some navigation requests failed, so those captures are partial. The 92 paired comparisons use deterministic local content. A separate isolated Studio comparison matched all 12 pairs across the sign-in screen, signed-in notification list and editor. It covered both viewports and themes. The most recent rerun of the public build also matched all 92 pairs. Hosted cross-provider sign-in and publication are separate functional checks.

Reproduce with scripts/verify-static-local.mjs and scripts/static-acceptance.mjs, using the original checkout and a clean, securely restored dataset. Keep the browser, data snapshot, viewport and color scheme fixed.
