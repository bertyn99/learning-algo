-- Algorune achievements / rune badges schema (Cloudflare D1)

ALTER TABLE users ADD COLUMN achievements_count INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS user_achievements (
  user_id TEXT NOT NULL,
  badge_id TEXT NOT NULL,
  unlocked_at TEXT NOT NULL,
  PRIMARY KEY (user_id, badge_id),
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_user_achievements_badge
  ON user_achievements (badge_id, unlocked_at ASC);
