# Local ranking refresh: bounded candidate generation

This operator-run tool is an incremental ranking maintenance path, not a new inference endpoint or a publication service. It never changes a database or deploys a release. It must be used with the existing score-manifest assembler and exact-ID/revision release gate.

## Preparation

Use the reviewed worker checkout at commit `47acb353fccb10524af39552355cd06c80d5a955`, not the whole draft PR as a release. Install its locked discovery dependencies with npm ci. Download the four existing E5 Small q8 public model assets (config, tokenizer, tokenizer config, quantized ONNX) from the same pinned model source described by that worker. The CLI checks their SHA-256 hashes before loading and the tracked worker tree must be clean. Use a private scratch folder; no credentials or private notice fields in inputs. The worker's direct HTTPS downloader restricts host, path, public DNS, TLS, byte size, timeout and redirects. Never bypass those checks.

## Inputs and command

Obtain complete current published notice IDs and discovery revisions by authorized read-only query. Match the current main score module before running. Prepare JSON arrays:

- catalogue: `[[public_uuid, revision], ...]` containing every published current and archived notice.
- changed-public-records: only new or changed exact revisions (max 10); each object contains id, revision, title, description, ordered terms (objects with only name), topics (strings), source_url and pdf. Use the public projection; omit private fields.
- vectors: `{"model":"e5-small-q8-f80102d3-v1","topics":[["topic name",[384 finite numbers]],...]}`, all 236 reviewed topic vectors from the existing verified isolated inventory. Confirm model and concept identity, read only. Never accept arbitrary vectors from a user request.

```sh
node scripts/refresh-score-local.mjs /path/to/clean-pinned-worker /path/to/verified-model \
  /private/catalogue.json /private/changed-public-records.json \
  /private/topic-vectors.json /private/candidate-scores.js
```

Existing scores are kept byte-for-byte as integers for unchanged revisions; withdrawn IDs are omitted only from the score artifact. New/revised records are processed locally; incomplete PDF extraction, source errors, excess batch, missing record, malformed vector or stale revisions stop the entire candidate. Do not substitute metadata-only scoring for a known PDF. The new web-recognized C-DAC wrapper is not yet supported by the older ingestion worker and therefore fails closed. If more than ten revisions differ, perform a separately reviewed bounded workflow instead of bypassing the cap.

## Release gate

Re-read the entire live published ID/revision set immediately before any candidate PR. Compare all topics and old score integers for every unchanged row, assert no synthetic/withdrawn IDs, and verify all changed PDF evidence. Never commit records, vectors, secrets, source PDFs or test fixtures as a score artifact. Candidate only, exact-head CI and preview qualification required; only promote under existing production release rules. If an official PDF is unreachable/partial, report it as pending and preserve existing keyword fallback.

## Runtime evidence (2026-12-29)

Pinned model hash checks passed. CPU encoder produced a valid 384-dimension vector; geography query vector exactly matched the isolated prior vector. All 236 topic vectors loaded. A private metadata-only synthetic new record was prepared with the real worker: 300 candidate IDs, 236 topics, zero score changes among all 299 prior IDs, one newly encoded passage. Candidate never published. This verifies incremental local processing, not production PDF evidence completeness or fully unattended publication.
