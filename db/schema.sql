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

