-- Algorune streak projections (Cloudflare D1)
-- Derived from progress_json on every sync so leaderboards / live-ops can query
-- habit data without parsing JSON. progress_json remains the source of truth.

ALTER TABLE users ADD COLUMN current_streak INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN longest_streak INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN streak_freezes INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN last_active_date TEXT;
