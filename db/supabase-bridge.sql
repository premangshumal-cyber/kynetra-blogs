-- Dedicated Kynetra Supabase preview only, after both supabase-search-preview files.
-- Keep discovery private and the original comparison settings constrained off.
DO $$ BEGIN
 IF current_database()<>'postgres' OR to_regclass('public.opportunities') IS NOT NULL OR
   NOT EXISTS(SELECT FROM discovery.settings WHERE singleton AND NOT enabled AND model='e5-small-q8-f80102d3-v1')
 THEN RAISE EXCEPTION 'Unexpected database'; END IF;
END $$;
CREATE SCHEMA kynetra_bridge;
REVOKE ALL ON SCHEMA kynetra_bridge FROM PUBLIC, anon, authenticated, service_role;
CREATE TABLE kynetra_bridge.control(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 reader bytea NOT NULL, writer bytea NOT NULL CHECK(writer<>reader),
 active boolean NOT NULL DEFAULT false, generation bigint NOT NULL DEFAULT 0
);
ALTER TABLE kynetra_bridge.control ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON kynetra_bridge.control FROM PUBLIC, anon, authenticated, service_role;

-- All access, including manifest access, requires an independent scoped capability.
CREATE FUNCTION kynetra_bridge.exchange(payload jsonb) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE
 action text:=payload->>'action'; cfg kynetra_bridge.control;
 token text:=current_setting('request.headers',true)::jsonb->>'x-kynetra-auth';
 result jsonb; ts tsquery; vec extensions.vector(384); doc jsonb; key_id uuid;
 old_hashes text[]; old_terms int[]; current_model text;
BEGIN
 SELECT * INTO STRICT cfg FROM kynetra_bridge.control WHERE singleton;
 IF token IS NULL OR length(token)<>64 OR sha256(convert_to(token,'UTF8')) IS DISTINCT FROM
   (CASE WHEN action='rank' THEN cfg.reader ELSE cfg.writer END) THEN
   RAISE insufficient_privilege USING MESSAGE='Access denied';
 END IF;
 SELECT model INTO STRICT current_model FROM discovery.settings WHERE singleton;
 IF payload->>'model' IS DISTINCT FROM current_model THEN RAISE EXCEPTION 'Model mismatch'; END IF;
 IF action='rank' THEN
  IF NOT cfg.active OR jsonb_array_length(payload->'ids')>500 OR length(payload->>'phrase')>4096
     OR length(payload->>'topic')>160 THEN RAISE EXCEPTION 'Reader unavailable'; END IF;
  ts:=to_tsquery('simple',nullif(payload->>'phrase',''));
  SELECT embedding INTO vec FROM discovery.topics WHERE topic=payload->>'topic';
  IF vec IS NULL AND payload->>'topic'<>'' THEN RAISE EXCEPTION 'Missing topic'; END IF;
  WITH c AS MATERIALIZED (
   SELECT o.*,r.cached FROM jsonb_to_recordset(payload->'ids') r(id uuid,revision int,cached boolean)
   JOIN discovery.opportunities o USING(id,revision)
   WHERE o.publish_at<=now() AND o.state IN ('published','archived')
  ), best AS (
   SELECT DISTINCT ON (p.id) p.id,p.page,b.body
   FROM discovery.parts p JOIN c USING(id,revision) JOIN discovery.passages b USING(hash)
   WHERE p.page>0 AND b.terms @@ ts ORDER BY p.id,ts_rank_cd(b.terms,ts) DESC,p.ordinal
  ), scores AS (
   SELECT p.id,max(1-(b.embedding OPERATOR(extensions.<=>) vec)) similarity,
    md5(string_agg(p.hash||':'||p.page,',' ORDER BY p.ordinal)) signature
   FROM discovery.parts p JOIN c USING(id,revision) JOIN discovery.passages b USING(hash) GROUP BY p.id
  )
  SELECT coalesce(jsonb_agg(jsonb_build_array(c.id,c.revision,s.signature,s.similarity,best.page,
   CASE WHEN best.page>0 THEN left(ts_headline('simple',best.body,ts,'MaxWords=18, MinWords=8, StartSel=[, StopSel=]'),220) END,
   CASE WHEN NOT c.cached THEN jsonb_build_object(
    'kind',c.kind,'title',c.title,'region',c.region,'closes',c.closes::text,
    'subjects',ARRAY(SELECT lower(t.name) FROM discovery.opportunity_terms t JOIN discovery.opportunity_links l ON t.id=l.term_id
     WHERE t.kind='subject' AND l.notice_id=c.id ORDER BY t.id),
    'core',concat_ws(' ',c.title,(SELECT string_agg(t.name,' ' ORDER BY t.id) FROM discovery.opportunity_terms t
     JOIN discovery.opportunity_links l ON t.id=l.term_id WHERE l.notice_id=c.id),
     c.metadata->>'research_specialisations',c.metadata->>'exam_name',c.metadata->>'reference'),
    'context',concat_ws(E'\n',c.description,c.extracted_text,c.metadata->'eligibility'->>'summary'),
    'eligibility',CASE WHEN payload->>'profile'='true' THEN c.metadata->'eligibility' END) END) ORDER BY c.id),'[]'::jsonb)
   INTO result FROM c JOIN scores s USING(id) LEFT JOIN best USING(id);
  RETURN jsonb_build_object('model',current_model,'rows',result);
 ELSIF action='manifest' THEN
  SELECT coalesce(jsonb_agg(jsonb_build_array(id,revision,sig)),'[]'::jsonb) INTO result FROM (
   SELECT o.id,o.revision,md5(string_agg(p.hash||':'||p.page,',' ORDER BY p.ordinal)) sig
   FROM discovery.opportunities o LEFT JOIN discovery.parts p USING(id,revision) GROUP BY o.id) t;
  RETURN jsonb_build_object('generation',cfg.generation,'rows',result,'model',current_model);
 ELSIF action='sync' THEN
  IF jsonb_array_length(payload->'changes') NOT BETWEEN 1 AND 10 THEN RAISE EXCEPTION 'Invalid batch'; END IF;
  UPDATE kynetra_bridge.control SET generation=generation+1 WHERE singleton AND generation=(payload->>'generation')::bigint;
  IF NOT FOUND THEN RAISE EXCEPTION 'Concurrent refresh'; END IF;
  FOR doc IN SELECT value FROM jsonb_array_elements(payload->'changes') LOOP
   key_id:=(doc->>'id')::uuid;
   SELECT array_agg(hash) INTO old_hashes FROM discovery.parts WHERE id=key_id;
   SELECT array_agg(term_id) INTO old_terms FROM discovery.opportunity_links WHERE notice_id=key_id;
   DELETE FROM discovery.opportunities WHERE id=key_id;
   IF doc->>'remove' IS DISTINCT FROM 'true' THEN
    IF (doc->'notice'->>'id')::uuid IS DISTINCT FROM key_id OR (doc->'notice'->>'publish_at')::timestamptz>now()
     OR jsonb_array_length(doc->'parts') NOT BETWEEN 1 AND 240 THEN RAISE EXCEPTION 'Invalid notice'; END IF;
    INSERT INTO discovery.opportunities SELECT * FROM jsonb_populate_record(null::discovery.opportunities,doc->'notice');
    INSERT INTO discovery.opportunity_terms SELECT * FROM jsonb_populate_recordset(null::discovery.opportunity_terms,doc->'terms')
     ON CONFLICT(id) DO UPDATE SET name=excluded.name,kind=excluded.kind;
    INSERT INTO discovery.opportunity_links SELECT key_id,(v->>'id')::int FROM jsonb_array_elements(doc->'terms') v;
    INSERT INTO discovery.passages(hash,body,embedding)
     SELECT v->>'hash',v->>'body',(v->>'embedding')::extensions.vector FROM jsonb_array_elements(doc->'parts') v
     ON CONFLICT(hash) DO NOTHING;
    INSERT INTO discovery.parts(id,revision,ordinal,page,hash)
     SELECT key_id,(doc->'notice'->>'revision')::int,(v->>'ordinal')::int,(v->>'page')::int,v->>'hash'
     FROM jsonb_array_elements(doc->'parts') v;
   END IF;
   DELETE FROM discovery.passages b WHERE b.hash=ANY(old_hashes) AND NOT EXISTS(SELECT FROM discovery.parts d WHERE d.hash=b.hash);
   DELETE FROM discovery.opportunity_terms t WHERE t.id=ANY(old_terms) AND NOT EXISTS(SELECT FROM discovery.opportunity_links l WHERE l.term_id=t.id);
  END LOOP;
  RETURN jsonb_build_object('model',current_model,'applied',jsonb_array_length(payload->'changes'));
 END IF;
 RAISE EXCEPTION 'Unknown operation';
END $fn$;
REVOKE ALL ON FUNCTION kynetra_bridge.exchange(jsonb) FROM PUBLIC, anon, authenticated, service_role;
GRANT USAGE ON SCHEMA kynetra_bridge TO anon;
GRANT EXECUTE ON FUNCTION kynetra_bridge.exchange(jsonb) TO anon;
CREATE FUNCTION public.kynetra_search_preview(payload jsonb) RETURNS jsonb
 LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT kynetra_bridge.exchange(payload) $$;
REVOKE ALL ON FUNCTION public.kynetra_search_preview(jsonb) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.kynetra_search_preview(jsonb) TO anon;
NOTIFY pgrst, 'reload schema';
