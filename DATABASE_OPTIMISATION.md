# Database optimisation

> **[14 December 2026 review](docs/RELEASE_REVIEW_20261214.md)** · Both Neon snapshots matched all 130 public IDs, 749 term links and 104 eligibility metadata records. Production retains one additional verified document outside public notices.

The production source is Neon PostgreSQL 17 in Singapore. A recovery branch pinned the source at LSN 0/2724B68. The source snapshot contained 22 application tables, 36 indexes and 40 constraints. Verification compared their definitions and all 1,158 rows after an isolated restore.

An EXPLAIN ANALYZE with BUFFERS on the isolated branch selected visible, open PhD notices ordered by closing date, publication time and ID. It returned 18 rows, removed 93 in a sequential scan, used a 27 kB in-memory quicksort, hit 31 shared buffers and read zero. Planning took 0.719 ms and execution 0.107 ms. At this size an additional index has no demonstrated benefit. Production indexes were preserved.

The existing serverless client reuses connections, caps its pool at two, sets a 10-second connection timeout and disables prepared statements for compatibility. The publisher takes a read-only repeatable-read transaction and sets a 15-second per-statement limit. Duplicate SQL with the same bound parameters is coalesced during a build. The first full snapshot used 154 distinct queries. Category and subject counts come from the public projection. The static serving path does not connect to Neon. Large detail batches and progressively larger shards should be remeasured as the dataset grows.

Production schema and data were not modified. The infrastructure staging role is restricted to reads and writes in the separate staging database.

The final public build loaded all visible notice details in one query and reused each row for the existing HTML renderer and mobile projection. For the same 106 notices the distinct SQL count fell from 154 to 49 (68% fewer). All 115 generated public JSON projections remained byte-identical. Production indexes and schema were preserved.

## 12 December 2026 — production readiness audit

Read-only Neon checks returned PostgreSQL 17.12, 22 tables, 36 indexes in both production and staging, and 40 production constraints. Both contain 106 published IDs, none missing/extra. Publication timestamps differ for 103 records and eligibility_review metadata differs for 11; titles, descriptions, official URLs, PDF IDs and terms matched. Production has 4 verified-document rows vs 3 staging; both have one published notice referring to an unverified local PDF ID. Reconcile before a fresh release; no production SQL writes or schema changes.

[DNS audit evidence](https://github.com/premangshumal-cyber/kynetra-blogs/actions/runs/48852948329) · [Integration PR #22](https://github.com/premangshumal-cyber/kynetra-blogs/pull/22)

## Reconciled release, 12 December 2026 IST

The production-owned public dataset matched isolated Neon on 130 IDs, 749 taxonomy links, 299 linked terms and document references. The offline build executed 57 distinct queries. No production schema or data migration was applied.

[Release verification and outstanding gates](docs/PRODUCTION_READINESS.md)


## 13 December 2026 IST · post-correction verification

Both databases agreed on 112 open and 18 archived IDs, 749 links, 104 eligibility metadata records and zero amendments. Generation used 57 distinct queries. See the [release review](docs/RELEASE_REVIEW_20261213.md).
