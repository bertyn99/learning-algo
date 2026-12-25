# Phase 2 — Verified Weekly Leagues (Future Architecture)

Status: **Planned** (Phase 0 SQL/merge hotfixes and Phase 1 local-first Leitner-5 SRS + Archaeologist Mastery Ranks are already implemented).

## Goals
- Pair the **Daily Ruin Trial** and **Echo Review** with small, calm weekly cohorts (8–12 players) that reinforce a 5–15 min/day habit.
- Prevent XP farming, cheating, and punitive demotion anxiety.

## 1. Anti-Cheat Verification (`POST /api/league/submit`)
Do **not** trust `PUT /api/progress/sync` client scores for public leaderboards.
Because `shared/engine/vm.ts`, `shared/engine/daily.ts`, and `shared/engine/scoring.ts` are pure TypeScript:
1. Client sends `{ kind: "daily" | "echo" | "campaign", levelId?, dateKey?, conceptId?, program, proc1 }`.
2. Worker regenerates the authoritative level (or loads the campaign level), replays the AST via `runProgram` + `runOracleSuite`, and computes verified points using `evaluateScore`.
3. Only the server writes to `league_entries`.

## 2. Database Schema (`migrations/0004_weekly_leagues.sql`)
Lazy ISO-week bucketing (`week_key = 'YYYY-Www'`) — **zero Cron Triggers required**:

```sql
CREATE TABLE IF NOT EXISTS league_cohorts (
  id TEXT PRIMARY KEY,
  week_key TEXT NOT NULL,
  rank_tier INTEGER NOT NULL,
  bucket_index INTEGER NOT NULL,
  member_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS league_entries (
  cohort_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  week_key TEXT NOT NULL,
  verified_points INTEGER NOT NULL DEFAULT 0,
  big_o_seals_count INTEGER NOT NULL DEFAULT 0,
  daily_clears INTEGER NOT NULL DEFAULT 0,
  echo_clears INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (cohort_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_league_entries_week_score
  ON league_entries (cohort_id, verified_points DESC);

ALTER TABLE users ADD COLUMN league_opt_in INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN league_alias TEXT;
```

## 3. Anti-Goodhart Scoring Rules
Award verified weekly points **only** for meaningful mastery (no farming Level 1):
- **Daily Ruin Trial:** once per calendar day (+ bonus for `Compact ◇` / `O(n)` / `O(log n)`).
- **Echo Review:** up to 2 per calendar day.
- **Campaign First Clear / New Star / New Seal:** delta points only when improving personal best.
- **No demotion zone:** celebrate Top 3 with seasonal laurel badges; keep cohorts calm and encouraging.

## 4. Cold-Start Cohorts
- Bucket players by `(week_key, rank_tier)` with max 12 members per cohort.
- When fewer than 6 real players are in a cohort, display clearly labeled **"Échos du Sanctuaire"** benchmark targets (e.g., *Par Déchiffreur*, *Par Archéologue*) — never fake human bots.

## 5. Privacy & Youth Safety
- **Opt-in toggle** (`league_opt_in`) defaulting to `0`.
- Optional auto-generated Runic alias (`Chouette-Runique-42`) so players never need to expose real names.
- Basic profanity filter on custom display names before showing them inside shared cohorts.
