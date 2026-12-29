-- Optional, run only after authorisation. No seed records.
-- For an existing experimental table, first audit duplicate exam identities.
-- The unique index will reject (not delete) duplicates so they can be reviewed.
CREATE TABLE IF NOT EXISTS kynetra_papers (
 id uuid PRIMARY KEY, revision integer NOT NULL DEFAULT 1 CHECK(revision >= 1),
 state text NOT NULL CHECK(state IN ('draft','published','archived')),
 payload jsonb NOT NULL CHECK (
   jsonb_typeof(payload)='object' AND
   payload ?& ARRAY['exam','board','year','subject','language','paper','source','verified','file'] AND
   jsonb_typeof(payload->'exam')='string' AND
   jsonb_typeof(payload->'board')='string' AND
   jsonb_typeof(payload->'year')='string' AND
   jsonb_typeof(payload->'subject')='string' AND
   jsonb_typeof(payload->'language')='string' AND
   jsonb_typeof(payload->'paper')='string' AND
   jsonb_typeof(payload->'source')='string' AND
   jsonb_typeof(payload->'verified')='string' AND
   jsonb_typeof(payload->'file')='string'
 ), changed timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS paper_state_changed ON kynetra_papers(state,changed DESC);
CREATE INDEX IF NOT EXISTS paper_state_page ON kynetra_papers(state,changed DESC,id DESC);
CREATE INDEX IF NOT EXISTS paper_page ON kynetra_papers(changed DESC,id DESC);
-- Identity comprises the six independent metadata fields, not its file URL.
-- Use a compact hash of a delimiter-separated normalized key to keep the index
-- bounded even for long, multi-byte fields. Validation rejects the delimiters.
CREATE UNIQUE INDEX IF NOT EXISTS paper_identity ON kynetra_papers (
 md5(
   lower(regexp_replace(btrim(payload->>'exam'), '[[:space:]]+', ' ', 'g')) || chr(31) ||
   lower(regexp_replace(btrim(payload->>'board'), '[[:space:]]+', ' ', 'g')) || chr(31) ||
   lower(regexp_replace(btrim(payload->>'year'), '[[:space:]]+', ' ', 'g')) || chr(31) ||
   lower(regexp_replace(btrim(payload->>'subject'), '[[:space:]]+', ' ', 'g')) || chr(31) ||
   lower(regexp_replace(btrim(payload->>'paper'), '[[:space:]]+', ' ', 'g')) || chr(31) ||
   lower(regexp_replace(btrim(payload->>'language'), '[[:space:]]+', ' ', 'g'))
 )
);
