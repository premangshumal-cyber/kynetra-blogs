# Infrastructure and experience integration candidate

Combines production `4648a0c` and infrastructure `0a602c3` without changing either original branch or production routing. Merged overlapping portal, reader and build changes and included experience CSS and immutable offline assets in the static release.

Previous tests apply to original branches only. Before production merge rerun clean build, full PostgreSQL tests, browser tests, offline static-asset checks, static generation and notice links, visual parity against current main, PDF range/digests, Studio and publication/withdrawal tests. Verify preview isolation, backups and rollback; do not change DNS, secrets or production data without approval.
