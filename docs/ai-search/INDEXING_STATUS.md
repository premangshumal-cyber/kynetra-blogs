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

## Refresh on 15 December 2026 at 20:53:23 IST

The last durable public-document update was 15:23:23 UTC. After removing the disposable Studio notice, the preview contained 267 indexed notices, 242 within the deadline window, 25 expired and zero explicitly archived. No pending, running or failed jobs remained. Eleven partial jobs need review. The 157 references now comprise 146 full (93.0%), three partial and eight without PDF text. In total 149 (94.9%) have page evidence across 147 distinct recovered digests. The remaining 110 notices have no direct PDF. There are 3,153 passage links including 2,879 PDF links, 3,134 distinct linked vectors, 3,149 stored vectors including unlinked rows, and 236 topics. Database size after the test was 28,131,328 bytes.

All 30 incomplete references were checked. The following are unique notice ID prefixes in the fixture. OCR coverage counts pages with text and cannot validate every character. The two NTA entries share a file.

| Outcome | Notice IDs |
| --- | --- |
| Previously missing, now full | cd891655, f8254c14, 8e0ce486, 883ec5ca, 00ad026d, eb2a63e7, f9a274a5, 9b4b2e1e, 16ef0393, 2a9942fa |
| Previously sparse, now full | a051a6c4, 6b39ffb7, 6a8a2bd2, f2ec70c4, 6df111aa, 6dfc2f20, 5b441cde, f5bf6f48, d5b24f62 |
| Sparse after English OCR | 0ef5c7c5 pages 4 and 8, 3b76ce3a page 2, 8fe8b567 page 2 |
| HTTP 503 at recheck | 904118af, 5503b888, 3b44fe5a, 08d78549 |
| HTTP 403 at recheck | 899346b0, 0a1bed94, 5883aca3 |
| Exceeded 12 MB cap | 5c269548 |

The worker used the pinned E5 model locally. Only changed links and new passage hashes were sent to discovery on the isolated branch in locked transactions after checking revision, publication and job state. No production writes. Check accessible source copies for the eight missing documents and inspect the four sparse pages manually. Do not automatically relax file limits or evade host restrictions.
