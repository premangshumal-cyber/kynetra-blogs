# Preview index · 15 December 2026, 19:46 IST

The counts below describe the independent Neon search preview. No production search schema was applied. The original production and infrastructure staging collections differed, with 267 and 130 public records respectively. We reconstructed a public-only snapshot from production including 1,540 term links. This is a search fixture, not a complete publishing backup. No private upload store or authentication data was copied.

| Measure | Count |
| --- | ---: |
| Public notices indexed at the snapshot revision | 267 of 267 |
| Active by publication and deadline | 242 |
| Closed or archived | 25 |
| Existing source-verified eligibility metadata | 96 |
| Direct PDF references including local uploads | 157 |
| Distinct document URLs | 155 |
| Fully processed references | 127 (80.9%) |
| References with some text but sparse pages | 12 |
| References with any PDF text | 139 (88.5%) |
| Distinct file digests recovered | 138 |
| Unavailable or over size limit | 18 references |
| Notices without a direct document reference | 110 |
| Indexed passage links, including metadata | 3,006 |
| PDF passage links | 2,732 |
| Distinct document vectors | 2,990 |
| Cached query vectors | 236 |
| Pending or running jobs at final check | 0 |
| Incomplete jobs including unrecovered PDFs | 30 |
| Failed embedding jobs | 0 |
| Total database size | 26 MB |
| Discovery tables and indexes | 16,932,864 bytes |

The final successful indexing timestamp was 2026-12-15 14:16:27 UTC. Counts measure extraction outcomes. A completed file can still contain OCR or layout errors. The 110 notices with no direct reference were searched through their public fields. A landing page alone does not count as a PDF.

A second controlled download pass recovered ten documents. Of 17 distinct outstanding URLs, 13 returned HTTP 503, three returned HTTP 403, and one exceeded the size cap. Duplicate URLs account for the difference between references and URLs. Four large documents were reprocessed with the higher passage limit. No protection was bypassed. Review individual incomplete records in Studio and verify retrievability before requeueing. Source status is a point-in-time measurement.

Initial backfill used isolated local download and extraction, optional OCR, local E5 encoding, then validated batches through the connected Neon service. Future revisions are eligible for the operator worker. No production index or unattended indexing schedule exists.
