-- Administrator-only mail preferences and private draft revisions.
CREATE TABLE IF NOT EXISTS studio_mail (
 key text PRIMARY KEY, revision integer NOT NULL DEFAULT 1, payload jsonb NOT NULL,
 changed_at timestamptz NOT NULL DEFAULT now()
);
