CREATE TABLE IF NOT EXISTS content_clock (
  singleton integer PRIMARY KEY CHECK (singleton = 1), version bigint NOT NULL
);
INSERT INTO content_clock VALUES (1, 0) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS articles (
  id text PRIMARY KEY, slug text UNIQUE NOT NULL, status text NOT NULL,
  scheduled_at timestamptz, document jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS articles_publication ON articles(status, scheduled_at);
CREATE TABLE IF NOT EXISTS campaigns (id text PRIMARY KEY, document jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS article_revisions (
  revision bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, article_id text NOT NULL,
  saved_at timestamptz NOT NULL DEFAULT now(), document jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS revisions_by_article ON article_revisions(article_id, revision DESC);
CREATE TABLE IF NOT EXISTS article_redirects (slug text PRIMARY KEY, article_id text NOT NULL REFERENCES articles ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS article_media (article_id text REFERENCES articles ON DELETE CASCADE, asset_id text NOT NULL, PRIMARY KEY(article_id, asset_id));
CREATE INDEX IF NOT EXISTS media_by_asset ON article_media(asset_id);
CREATE TABLE IF NOT EXISTS activity (revision bigint PRIMARY KEY, action text NOT NULL, record_id text NOT NULL, recorded_at timestamptz NOT NULL DEFAULT now());

CREATE TABLE IF NOT EXISTS studio_users (
 id text PRIMARY KEY, username text NOT NULL UNIQUE, role text NOT NULL CHECK(role IN ('administrator','editor','author')), enabled boolean NOT NULL DEFAULT true, salt text NOT NULL, password_hash text NOT NULL
);
CREATE TABLE IF NOT EXISTS studio_sessions (
 digest text PRIMARY KEY, user_id text NOT NULL REFERENCES studio_users, expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_by_expiry ON studio_sessions(expires_at);
CREATE TABLE IF NOT EXISTS login_attempts (bucket text PRIMARY KEY,began timestamptz NOT NULL,count int NOT NULL);
CREATE TABLE IF NOT EXISTS asset_grants(asset_id text NOT NULL,user_id text NOT NULL REFERENCES studio_users,PRIMARY KEY(asset_id,user_id));
CREATE TABLE IF NOT EXISTS appearance(singleton integer PRIMARY KEY CHECK(singleton=1), version bigint NOT NULL DEFAULT 0,draft jsonb NOT NULL DEFAULT '{}',live jsonb NOT NULL DEFAULT '{}');
INSERT INTO appearance(singleton) VALUES(1) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS appearance_history(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,saved_at timestamptz DEFAULT now(),document jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS daily_counts(day date NOT NULL,kind text NOT NULL,target text NOT NULL,count bigint NOT NULL,PRIMARY KEY(day,kind,target));
CREATE TABLE IF NOT EXISTS editorial_pages(slug text PRIMARY KEY, revision bigint NOT NULL DEFAULT 0, draft jsonb NOT NULL,live jsonb);
CREATE TABLE IF NOT EXISTS reader_comments(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,article_id text NOT NULL REFERENCES articles ON DELETE CASCADE,display_name text NOT NULL,message text NOT NULL,status text NOT NULL DEFAULT 'pending',created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS comments_article_status ON reader_comments(article_id,status,created_at);
CREATE TABLE IF NOT EXISTS publishing_cutover(singleton integer PRIMARY KEY CHECK(singleton=1),source_sha text NOT NULL);
