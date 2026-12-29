-- Optional, run only after authorisation. No seed records.
CREATE TABLE IF NOT EXISTS kynetra_papers (
 id uuid PRIMARY KEY, revision integer NOT NULL DEFAULT 1,
 state text NOT NULL CHECK(state IN ('draft','published','archived')),
 payload jsonb NOT NULL, changed timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS paper_state_changed ON kynetra_papers(state,changed DESC);
