-- Algorune cloud progression & leaderboard schema (Cloudflare D1)

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username_lower TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  pin_hash TEXT NOT NULL,
  session_token_hash TEXT,
  total_points INTEGER NOT NULL DEFAULT 0,
  total_stars INTEGER NOT NULL DEFAULT 0,
  completed_levels INTEGER NOT NULL DEFAULT 0,
  runic_seals_count INTEGER NOT NULL DEFAULT 0,
  progress_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_users_session
  ON users (session_token_hash);

CREATE INDEX IF NOT EXISTS idx_users_leaderboard
  ON users (total_points DESC, total_stars DESC, completed_levels DESC, updated_at ASC);

CREATE TABLE IF NOT EXISTS user_level_scores (
  user_id TEXT NOT NULL,
  level_id INTEGER NOT NULL,
  stars INTEGER NOT NULL,
  best_score INTEGER NOT NULL,
  best_commands INTEGER NOT NULL,
  best_steps INTEGER NOT NULL,
  best_time_sec REAL NOT NULL,
  runic_seals_json TEXT NOT NULL DEFAULT '[]',
  seal_earned TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, level_id),
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_user_level_scores_leaderboard
  ON user_level_scores (level_id, best_score DESC, best_commands ASC, best_steps ASC);
