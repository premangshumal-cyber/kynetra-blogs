-- Apply as a single transaction. Staging has automatic SELECT grants on new tables.
BEGIN;
DO $$
BEGIN
 IF current_database() <> 'kynetra_staging'
    OR current_setting('neon.branch_id',true) IS DISTINCT FROM 'br-shy-lake-biuj76jy'
    OR current_setting('neon.project_id',true) IS DISTINCT FROM 'bold-snow-15844792'
 THEN RAISE EXCEPTION 'Unexpected staging target';
 END IF;
END $$;
CREATE TABLE IF NOT EXISTS public.studio_mail (
 key text PRIMARY KEY, revision integer NOT NULL DEFAULT 1, payload jsonb NOT NULL,
 changed_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON TABLE public.studio_mail FROM PUBLIC, kynetra_integration_reader, kynetra_edge_actions;
DO $$
BEGIN
 IF has_table_privilege('kynetra_integration_reader','public.studio_mail','select')
    OR has_table_privilege('kynetra_edge_actions','public.studio_mail','select')
    OR NOT has_table_privilege('kynetra_studio_stage','public.studio_mail','select')
 THEN RAISE EXCEPTION 'Unexpected mailbox access';
 END IF;
END $$;
COMMIT;
