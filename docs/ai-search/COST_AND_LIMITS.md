# Cost and operational limits

Checked 15 December 2026. No paid service, plan change, additional storage product, advertisement or billing setting was enabled. The new Neon project belongs to the connected Free organisation. No online AI requests were sent.

| Service | Relevant evidence and decision |
| --- | --- |
| Cloudflare Workers AI | [Pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) lists 10,000 shared neurons daily, with paid overages only on Workers Paid. BGE-M3 is listed at 1,075 neurons per million input tokens. [Limits](https://developers.cloudflare.com/workers-ai/platform/limits/) lists 3,000 text embedding requests per minute by default. [Workers Free](https://developers.cloudflare.com/workers/platform/limits/) lists 100,000 requests daily. Account plan, remaining balance and billing prerequisites could not be verified in the dashboard. The application budget for online inference is zero. No proxy, Workers route or token was created. |
| BGE-M3 | [Cloudflare model card](https://developers.cloudflare.com/workers-ai/models/bge-m3/) lists @cf/baai/bge-m3, multilingual support, batch processing and 60,000 tokens of context. [Upstream](https://huggingface.co/BAAI/bge-m3) describes 8,192 tokens. No live shape, batch ceiling or truncation behaviour was validated. Do not assume provider parity. |
| Selected model | [Multilingual E5 Small](https://huggingface.co/intfloat/multilingual-e5-small) via [quantised ONNX](https://huggingface.co/Xenova/multilingual-e5-small). 384 dimensions, query and passage prefixes, normalised mean pooling. Local CPU only. No daily online allowance or API credential needed. Operator compute and periodic reindexing remain dependencies. |
| Neon | [Free limits](https://neon.com/pricing/) list 100 CU-hours per project monthly and 1 GB storage per project. Preview on 0.25 CU. Check the provider meter before scheduling. The preview is independent of production and infrastructure staging. |
| Vercel | [Fair use](https://vercel.com/docs/limits/fair-use-guidelines) restricts Hobby to non-commercial personal use. The connected team response did not identify the billing tier. Verify eligibility before monetisation. Existing ads.txt authorisation alone does not establish ad delivery. No ad feature was enabled. |
| Blob | [Usage](https://vercel.com/docs/vercel-blob/usage-and-pricing) lists Hobby allowances of 1 GB storage and 10 GB transfer. No new production upload or backup was made. The preview uses public links and derived passages. |

The application uses the existing database pool of two connections per instance. Query vectors are immutable for the model version. No personalised result cache is used. The reader has per-instance search pressure relief for recognised client addresses, 40 requests per minute. This is not a distributed network limit. Online AI usage and overage exposure from this implementation are both zero. Provider-wide usage was not audited.

## Follow-up evidence

The repository is public. [GitHub billing](https://docs.github.com/en/actions/concepts/billing-and-usage) covers standard hosted runners on public repositories. This does not establish database headroom, protected secret provisioning, schedule reliability or approval for an ongoing indexing service. No cron job, persistent runner, actions secret, paid plan or new service was enabled. Keep the bounded operator method. Neon reported a Free organisation and the isolated project reported 485 compute seconds, 1,932 active seconds and 7,106,743 transfer bytes at one check of its current period. These are project counters and may lag. Do not infer charges or exact remaining quota from them.

Cloudflare authentication and the BGE-M3 catalogue entry were confirmed. The subscription request did not yield a verifiable plan. The [daily free allocation](https://developers.cloudflare.com/workers-ai/platform/pricing/) is 10,000 neurons, shared. No model request, credential or switch was made. Retain offline E5.

[Vercel Terms §4](https://vercel.com/legal/terms) restrict Hobby to personal or non-commercial use. Team metadata did not return the plan and costs queries returned costs_not_found. Neither proves eligibility to monetise. Review the actual plan and intended advertising use before release. No spend was authorised. No paid service was started. No account-wide invoice audit is claimed.
