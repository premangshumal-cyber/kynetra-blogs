# Protected staging verification

On 13 December 2026 IST the protected staging environment listed both required secret names and the account variable. GitHub restricts the environment to integration/infra-experience. The first run uses the repository switch set to `verify`. No upload is allowed in this mode.

Check the generated notice ID digest against the current Neon membership for each release. The current reference for 130 IDs is `7a265d22dc4548689f148f2c0ff948e825f2d494251083e26dc32e682eac62d6`. Refresh the reference if content changes. A successful read-only run does not prove write permission, branch propagation or Studio publication.

On failure, restore the switch to `false` and resolve the failed stage privately. Keep the daily editorial workflow separate. Never include provider errors, authentication information or connection details in public logs.

## Initial rehearsal passed

[Run 49028972842](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/49028972842) passed 11 of 11 tests and the read-only preflight. It built 842 files and three media objects with the expected 130-ID digest, reported 11 deployments this month and requested no upload. The concurrent [web checks](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/49028978785) passed verification and both browsers. Cloudflare showed the account token active with Pages Write. Both Neon status sets and payload, mapping and document digests still matched.

The next run targets only the integration preview. Confirm the exact branch alias and immutable deployment independently before testing any lifecycle change. Production remains on hold.

## Hosted acceptance and rollover · 14 December 2026 IST

[Run 49029256987](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/49029256987) deployed integration commit `ce759b9629535b8b51e398a22d69a8054151fae4`. Deployment `4096344a-33b6-4179-8a3b-e8949ae06f7c` and the original slash-branch alias both passed 539 checks each, including HTML, mobile details, redirects, private routes and PDF bytes. The old alias mismatch is resolved. This was a push-triggered run. The two-hour schedule is still absent from main.

Two notices closed on 13 December. Fresh Neon reads, an isolated restoration and the regenerated production and staging candidates agree on all 130 public IDs, 749 term links, 104 eligibility metadata entries, 96 forms, three local PDFs and zero amendments. The publisher now checks public API pagination against every sealed status group, rejecting stale, duplicate and missing IDs. The current sorted LF-joined ID hashes without a trailing newline are

| Status | Notices | SHA-256 |
| --- | ---: | --- |
| Open | 110 | `1cf3df7ba3fc64bb6aa7c66e4cbfcf0d899d41eb4e32dd38e8df2bf914cf644b` |
| Archived | 20 | `f56c50a5224f7afb910d943c788229374c05c4f38952e3289f37788ce2bd0e21` |

The local test suite passed 60 of 60 tests. Current production remains unchanged. Preserve updated mail DNS and obtain a current export before any routing change. Never apply the earlier null MX backup as a whole.
