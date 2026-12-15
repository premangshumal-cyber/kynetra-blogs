-- Apply separately after db/schema.sql. A disposable derivative of public notices.
CREATE EXTENSION IF NOT EXISTS vector;
CREATE SCHEMA IF NOT EXISTS discovery;
REVOKE ALL ON SCHEMA discovery FROM PUBLIC;
CREATE TABLE IF NOT EXISTS discovery.settings (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 enabled boolean NOT NULL DEFAULT false,
 model text NOT NULL DEFAULT 'e5-small-q8-f80102d3-v1' CHECK(model='e5-small-q8-f80102d3-v1')
);
INSERT INTO discovery.settings DEFAULT VALUES ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS discovery.jobs (
 id uuid PRIMARY KEY REFERENCES opportunities(id) ON DELETE CASCADE,
 revision integer NOT NULL,
 state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','running','ready','partial','failed')),
 attempts int NOT NULL DEFAULT 0, retry_at timestamptz DEFAULT now(), last_attempt timestamptz,
 indexed_at timestamptz, error text, source_hash text, lease uuid
);
CREATE TABLE IF NOT EXISTS discovery.passages (
 hash text PRIMARY KEY, body text NOT NULL CHECK(length(body) BETWEEN 1 AND 2000),
 terms tsvector GENERATED ALWAYS AS (to_tsvector('simple',body)) STORED,
 embedding vector(384) NOT NULL
);
CREATE INDEX IF NOT EXISTS discovery_terms ON discovery.passages USING gin(terms);
CREATE TABLE IF NOT EXISTS discovery.parts (
 id uuid REFERENCES discovery.jobs(id) ON DELETE CASCADE, revision int NOT NULL,
 ordinal int NOT NULL, page int NOT NULL, hash text NOT NULL REFERENCES discovery.passages(hash),
 PRIMARY KEY(id,ordinal)
);
CREATE INDEX IF NOT EXISTS discovery_parts_hash ON discovery.parts(hash);
CREATE TABLE IF NOT EXISTS discovery.topics (topic text PRIMARY KEY, embedding vector(384) NOT NULL);
CREATE TABLE IF NOT EXISTS discovery.metrics (day date, topic text, hits int DEFAULT 0, empty int DEFAULT 0, PRIMARY KEY(day,topic));
-- A new revision is immediately searchable via existing fields. No write trigger on publishing.
CREATE OR REPLACE VIEW discovery.public_jobs AS
 SELECT o.id,o.revision,o.kind,o.publish_at,o.closes,o.state AS publication,
 (o.pdf ~ '^[0-9a-f]{64}[.]pdf$' OR o.source_url ~* '[.]pdf($|[?#])') AS has_pdf,
 CASE WHEN j.revision IS DISTINCT FROM o.revision THEN 'pending' ELSE j.state END AS state,
 j.attempts,j.last_attempt,j.indexed_at,j.error,j.retry_at,j.source_hash
 FROM opportunities o LEFT JOIN discovery.jobs j ON j.id=o.id AND j.revision=o.revision
 WHERE o.state IN ('published','archived') AND o.publish_at<=now();
CREATE OR REPLACE FUNCTION discovery.ingest(payload jsonb) RETURNS integer
 LANGUAGE plpgsql AS $fn$
 DECLARE d jsonb; n integer:=0;
 BEGIN
 IF payload->>'model' IS DISTINCT FROM (SELECT model FROM discovery.settings) THEN RAISE EXCEPTION 'Wrong model'; END IF;
 FOR d IN SELECT * FROM jsonb_array_elements(payload->'documents') LOOP
  PERFORM 1 FROM opportunities WHERE id=(d->>'id')::uuid AND revision=(d->>'revision')::int
   AND state IN ('published','archived') AND publish_at<=now() FOR SHARE;
  IF NOT FOUND THEN CONTINUE; END IF;
  INSERT INTO discovery.jobs AS j(id,revision,state,source_hash,error,indexed_at,last_attempt,attempts,retry_at)
   VALUES ((d->>'id')::uuid,(d->>'revision')::int,CASE WHEN d->>'error' IS NULL THEN 'ready' ELSE 'partial' END,
    d->>'digest',d->>'error',now(),now(),CASE WHEN d->>'error' IS NULL THEN 0 ELSE 1 END,
    now()+CASE WHEN d->>'error' IS NULL THEN interval '7 days' ELSE interval '2 hours' END)
   ON CONFLICT(id) DO UPDATE SET revision=excluded.revision,state=excluded.state,error=excluded.error,
   source_hash=excluded.source_hash,indexed_at=now(),last_attempt=now(),lease=null,
   attempts=CASE WHEN excluded.error IS NULL THEN 0 ELSE j.attempts END,
   retry_at=now()+CASE WHEN excluded.error IS NULL THEN interval '7 days' ELSE interval '1 hour'*power(2,least(j.attempts,5)) END
   WHERE j.lease IS NOT DISTINCT FROM (d->>'lease')::uuid;
  IF NOT FOUND THEN CONTINUE; END IF;
  DELETE FROM discovery.parts WHERE id=(d->>'id')::uuid;
  INSERT INTO discovery.parts SELECT (d->>'id')::uuid,(d->>'revision')::int,i::int,(v->>'page')::int,v->>'hash'
   FROM jsonb_array_elements(d->'parts') WITH ORDINALITY AS p(v,i);
  n:=n+1;
 END LOOP;
 RETURN n;
 END $fn$;

-- Optional Studio worker. Deployment must explicitly opt in as well.
CREATE TABLE IF NOT EXISTS discovery.worker_budget (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 day date NOT NULL DEFAULT (now() AT TIME ZONE 'UTC')::date,
 seconds int NOT NULL DEFAULT 0 CHECK(seconds BETWEEN 0 AND 240),
 reserved int NOT NULL DEFAULT 0 CHECK(reserved BETWEEN 0 AND 150),
 until_at timestamptz NOT NULL DEFAULT '-infinity'
);
INSERT INTO discovery.worker_budget DEFAULT VALUES ON CONFLICT DO NOTHING;
