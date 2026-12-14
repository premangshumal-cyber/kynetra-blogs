# Studio deployment status · 14 December 2026

**Preview only.** Production remained on main. The infrastructure PR [#22](https://github.com/premangshumal-cyber/kynetra-blogs/pull/22) remains separate and open.

| Build | Commit | Vercel deployment |
|---|---|---|
| Production / retained rollback | 4648a0c93255553568539b57f68605ebd5ceb304 | dpl_GpNRW6NxBRNyNbN1kugQzvD4eRMt |
| Integration baseline | 361f60a25eed2bbb62f63597581e2617a9b932b9 | dpl_56cehdCpoWmjURKBTBPYF8tRXkdN |
| [Login-only PR #23](https://github.com/premangshumal-cyber/kynetra-blogs/pull/23) against main | 382f2b04dcc74d7c94746ac5e8da6077a1daccb2 | dpl_FYtGA5NznY6PcFBtyA3rPQnjBTF9 |
| Feature login checkpoint | 5707d4f0f4af9b76437070c6f6af7a83606c419c | dpl_43HxobZyBxG5EEKZTYqZDCqdqzKT |
| Feature implementation | e813e09fc772dde2f4368306ff29fbe48f2a17a3 | dpl_4Hc81e15C7tJ8rcYusF88ujTPd9Y |

The [login-only preview](https://kynetra-blogs-d6qgitw8k-premangshu.vercel.app/studio) and [feature preview](https://kynetra-blogs-44aslekuh-premangshu.vercel.app/studio) reached READY. Both Studio pages returned HTTP 200 with the retry control. The feature page also contained the new filters. Authenticated testing used isolated local servers. No provider credentials, provider settings, production data or aliases were changed. No paid resources were provisioned.

## Release gates

Keep the feature targeted at integration/infra-experience. Never promote that preview to release the urgent fix. PR #23 contains only studio.html, studio-client.js and web/management.js. Its CI passed. Confirm isolated hosted identity and database bindings before authenticating there. Hosted cold/warm performance, native autofill, visual differences and the intermittent test timeout still need qualification. Production smoke checks for the new code have not occurred.

## Rollback

The production deployment above was checked READY and retained. No rollback was executed. Before a later release, record the then-current good production ID. If regression occurs, restore that verified deployment in Vercel and verify the domain, public notice IDs, Studio sign-in, Lock, worker version and publication pipeline. Revert the corresponding Studio commit through review. Do not restore a database snapshot or change DNS for this client rollback. Preserve unsaved work before refreshing existing tabs.
