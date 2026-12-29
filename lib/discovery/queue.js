// Shared by reservation, hosted selection and the locked CLI claim.
// Abandoned final attempts must also reach runBatch for terminal cleanup.
export const dueJob = `(state='pending'
 OR (state IN ('partial','failed') AND attempts<3 AND retry_at<=now())
 OR (state='running' AND last_attempt<now()-interval '20 minutes')
 OR (state='ready' AND has_pdf AND retry_at<=now()))`;

export const nextJob = `SELECT id FROM discovery.public_jobs
 WHERE (SELECT enabled FROM discovery.settings WHERE singleton) AND ${dueJob}
 ORDER BY (state='pending') DESC,(state='ready'),
  (publication='published' AND (closes IS NULL OR closes>=(now() AT TIME ZONE 'Asia/Kolkata')::date)) DESC,
  retry_at NULLS FIRST,publish_at DESC,id LIMIT 1`;
