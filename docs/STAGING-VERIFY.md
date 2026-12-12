# Protected staging verification

On 13 December 2026 IST the protected staging environment listed both required secret names and the account variable. GitHub restricts the environment to integration/infra-experience. The first run uses the repository switch set to `verify`. No upload is allowed in this mode.

Check the generated notice ID digest against the current Neon membership for each release. The current reference for 130 IDs is `7a265d22dc4548689f148f2c0ff948e825f2d494251083e26dc32e682eac62d6`. Refresh the reference if content changes. A successful read-only run does not prove write permission, branch propagation or Studio publication.

On failure, restore the switch to `false` and resolve the failed stage privately. Keep the daily editorial workflow separate. Never include provider errors, authentication information or connection details in public logs.
