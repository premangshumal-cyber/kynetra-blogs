# Security and privacy

Only the admin branch of the existing authenticated Studio POST endpoint serves management operations. Browser sessions retain the established same-origin check. Requests cannot submit SQL, provider model IDs, prompt instructions or PDF download destinations. There is no online model endpoint. Only the search preview branch has the new sensitive Vercel database variable.

The public search route validates length, reuses existing structured SQL filters, binds parameters and builds ranking information with a server-only Symbol. A second visibility and revision check guards the final result. Default active results exclude expired records, with the original archive and document-category semantics preserved. The isolated integration tests cover withdrawal, revision changes, role isolation, stale result rejection, mismatched model input and controlled failures.

Query responses use private no-store, no-referrer and noindex headers. Existing service-worker query exclusion is preserved. The analytics client drops query-bearing page events. When enabled, database metrics aggregate only recognised topics without a parsed profile. The worker prunes daily counts older than 30 days during runs. Retention depends on regular execution. A URL can remain in history and hosting logs. Check the live, Studio-managed privacy text before launch, as saved editorial content can override the repository template.

No credentials, extracted documents, query logs or authentication data belong in Git. The benchmark contains public IDs and curated test queries. No external AI calls were made. The new rate limiter is local to each server instance. A distributed abuse-control test, a complete independent security audit and a hosted authenticated preview publishing cycle are outstanding.

## Isolated acceptance follow-up

A protected immutable preview required an expiring deployment-specific access link for authenticated HTTP POSTs. Anonymous Studio management returned 401. A dedicated temporary named administrator authenticated using the application's password flow. Only disposable notices and public source files were used. The test login, session, notice and three fixture-only passage vectors were removed. Zero Studio users and sessions and no test passage matches remained. The deployment-specific link was revoked and its protection list was empty. No production session, credential or private object was used.

Direct worker execution now uses a reserved TLS session with certificate verification, a bounded statement timeout, a session lock and redacted error messages. The controlled preview transfer checked expected public revisions and used transaction-level locking. Per-instance limiting still cannot impose a distributed budget. Audit log retention, privacy copy and distributed protection before release. Host-level request logs can contain URL parameters.

The production policy at /privacy was reviewed read-only. There was no custom live privacy override and the analytics setting was false. The preview template now explains topic counters and actual worker-dependent retention. An HTTP fixture with analytics explicitly enabled verified that DNT, Sec-GPC, HEAD and an exam-profile search wrote zero counts and an ordinary recognised GET wrote one. Public query parameters cannot force measurement.
