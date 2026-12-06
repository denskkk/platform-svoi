-- Допис з особистого акаунта, схожий на рекламу бізнесу (для перевірки адміністратором; additive)
CREATE TABLE IF NOT EXISTS post_flags (
  post_flag_id SERIAL PRIMARY KEY,
  post_id INTEGER NOT NULL UNIQUE REFERENCES posts(post_id) ON DELETE CASCADE,
  author_id INTEGER NOT NULL,
  reasons TEXT NOT NULL DEFAULT '',
  score INTEGER NOT NULL DEFAULT 0,
  status VARCHAR(12) NOT NULL DEFAULT 'new',
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS post_flags_status_created_idx ON post_flags(status, created_at DESC);
