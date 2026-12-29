-- Dedicated empty Supabase sandbox only. Never apply to a publishing database.
-- Private snapshot for comparison with discovery/search.js. No public RPC or worker.
DO $$
BEGIN
 IF current_database() <> 'postgres' OR to_regnamespace('discovery') IS NOT NULL
    OR to_regclass('public.opportunities') IS NOT NULL OR to_regclass('public.publishing_cutover') IS NOT NULL
    OR to_regrole('anon') IS NULL OR to_regrole('authenticated') IS NULL THEN
   RAISE EXCEPTION 'Expected a fresh, separate Supabase search sandbox';
 END IF;
END $$;
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;
CREATE SCHEMA discovery;
REVOKE ALL ON SCHEMA discovery FROM PUBLIC, anon, authenticated, service_role;
CREATE TABLE discovery.settings(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 model text NOT NULL DEFAULT 'e5-small-q8-f80102d3-v1' CHECK(model='e5-small-q8-f80102d3-v1'),
 enabled boolean NOT NULL DEFAULT false CHECK(NOT enabled)
);
INSERT INTO discovery.settings DEFAULT VALUES;
CREATE TABLE discovery.opportunities(
 id uuid PRIMARY KEY, revision integer NOT NULL CHECK(revision>0), UNIQUE(id,revision),
 title text NOT NULL, kind text NOT NULL, region text NOT NULL, closes date,
 publish_at timestamptz NOT NULL, state text NOT NULL CHECK(state IN ('published','archived')),
 description text NOT NULL, extracted_text text NOT NULL CHECK(length(extracted_text)<=4000),
 metadata jsonb NOT NULL CHECK(jsonb_typeof(metadata)='object' AND
  metadata - ARRAY['eligibility','research_specialisations','exam_name','exam_group','reference'] = '{}'::jsonb)
);
CREATE TABLE discovery.opportunity_terms(id integer PRIMARY KEY, kind text NOT NULL, name text NOT NULL);
CREATE TABLE discovery.opportunity_links(
 notice_id uuid REFERENCES discovery.opportunities ON DELETE CASCADE,
 term_id integer REFERENCES discovery.opportunity_terms, PRIMARY KEY(notice_id,term_id)
);
CREATE INDEX opportunity_links_term ON discovery.opportunity_links(term_id);
CREATE TABLE discovery.passages(
 hash text PRIMARY KEY, body text NOT NULL CHECK(length(body) BETWEEN 1 AND 2000),
 CHECK(hash=encode(sha256(convert_to(body,'UTF8')),'hex')),
 terms tsvector GENERATED ALWAYS AS (to_tsvector('simple',body)) STORED,
 embedding extensions.vector(384) NOT NULL CHECK(abs(extensions.vector_norm(embedding)-1)<0.001)
);
CREATE INDEX passage_terms ON discovery.passages USING gin(terms);
CREATE TABLE discovery.parts(
 id uuid NOT NULL, revision integer NOT NULL, ordinal integer NOT NULL CHECK(ordinal>0),
 page integer NOT NULL CHECK(page>=0), hash text NOT NULL REFERENCES discovery.passages,
 FOREIGN KEY(id,revision) REFERENCES discovery.opportunities(id,revision) ON DELETE CASCADE,
 PRIMARY KEY(id,ordinal)
);
CREATE INDEX parts_hash ON discovery.parts(hash);
CREATE TABLE discovery.topics(
 topic text PRIMARY KEY,
 embedding extensions.vector(384) NOT NULL CHECK(abs(extensions.vector_norm(embedding)-1)<0.001)
);
REVOKE ALL ON ALL TABLES IN SCHEMA discovery FROM PUBLIC, anon, authenticated, service_role;
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['settings','opportunities','opportunity_terms','opportunity_links','passages','parts','topics']
 LOOP
   EXECUTE format('ALTER TABLE discovery.%I ENABLE ROW LEVEL SECURITY',t);
 END LOOP;
END $$;
