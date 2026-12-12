# Protected staging verification

On 13 December 2026 IST the protected staging environment listed both required secret names and the account variable. GitHub restricts the environment to integration/infra-experience. The first run uses the repository switch set to `verify`. No upload is allowed in this mode.

Check the generated notice ID digest against the current Neon membership for each release. The current reference for 130 IDs is `7a265d22dc4548689f148f2c0ff948e825f2d494251083e26dc32e682eac62d6`. Refresh the reference if content changes. A successful read-only run does not prove write permission, branch propagation or Studio publication.

On failure, restore the switch to `false` and resolve the failed stage privately. Keep the daily editorial workflow separate. Never include provider errors, authentication information or connection details in public logs.

## Initial rehearsal passed

[Run 49028972842](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/49028972842) passed 11 of 11 tests and the read-only preflight. It built 842 files and three media objects with the expected 130-ID digest, reported 11 deployments this month and requested no upload. The concurrent [web checks](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/49028978785) passed verification and both browsers. Cloudflare showed the account token active with Pages Write. Both Neon status sets and payload, mapping and document digests still matched.

The next run targets only the integration preview. Confirm the exact branch alias and immutable deployment independently before testing any lifecycle change. Production remains on hold.
