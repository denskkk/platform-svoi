-- Опитування в дописах: варіанти відповіді й голоси (один голос на людину)
CREATE TABLE IF NOT EXISTS post_polls (
  poll_id SERIAL PRIMARY KEY,
  post_id INTEGER NOT NULL UNIQUE REFERENCES posts(post_id) ON DELETE CASCADE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS post_poll_options (
  option_id SERIAL PRIMARY KEY,
  poll_id INTEGER NOT NULL REFERENCES post_polls(poll_id) ON DELETE CASCADE,
  text VARCHAR(80) NOT NULL,
  position INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS post_poll_options_poll_idx ON post_poll_options(poll_id, position);
CREATE TABLE IF NOT EXISTS post_poll_votes (
  vote_id SERIAL PRIMARY KEY,
  poll_id INTEGER NOT NULL REFERENCES post_polls(poll_id) ON DELETE CASCADE,
  option_id INTEGER NOT NULL REFERENCES post_poll_options(option_id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  CONSTRAINT post_poll_votes_poll_user_key UNIQUE (poll_id, user_id)
);
CREATE INDEX IF NOT EXISTS post_poll_votes_option_idx ON post_poll_votes(option_id);
