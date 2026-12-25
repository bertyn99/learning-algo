import type { H3Event } from "h3";
import type { CloudUserSummary } from "#shared/schemas/cloudProgress.zod";
import type { ProgressSave } from "#shared/schemas/progress.zod";
import { deleteCookie, getCookie, setCookie } from "h3";
import { evaluateAchievements } from "#shared/engine/achievements";
import { computeProgressStats, mergeProgressSaves } from "#shared/engine/progressMerge";
import { createDefaultProgressSave, migrateProgress } from "#shared/schemas/progress.zod";

export const SESSION_COOKIE_NAME = "algorune_session";
const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 90; // 90 days

interface D1PreparedStatementLike {
  bind: (...values: unknown[]) => D1PreparedStatementLike;
  first: <T = Record<string, unknown>>() => Promise<T | null>;
  run: () => Promise<unknown>;
}

interface D1DatabaseLike {
  prepare: (query: string) => D1PreparedStatementLike;
  batch: (statements: D1PreparedStatementLike[]) => Promise<unknown[]>;
}

export interface StoredUserRecord {
  id: string;
  username_lower: string;
  display_name: string;
  pin_hash: string;
  session_token_hash: string | null;
  total_points: number;
  total_stars: number;
  completed_levels: number;
  runic_seals_count: number;
  achievements_count?: number;
  current_streak?: number;
  longest_streak?: number;
  streak_freezes?: number;
  last_active_date?: string | null;
  progress_json: string;
  created_at: string;
  updated_at: string;
}

function getD1(event: H3Event): D1DatabaseLike | null {
  const cf = event.context.cloudflare as { env?: { DB?: D1DatabaseLike } } | undefined;
  return cf?.env?.DB ?? null;
}

// Local dev fallback when Cloudflare D1 binding is unavailable (e.g. nuxt dev)
const devGlobal = globalThis as typeof globalThis & {
  __algoruneDevUsers?: Map<string, StoredUserRecord>;
};

function getDevUsersMap(): Map<string, StoredUserRecord> {
  if (!devGlobal.__algoruneDevUsers) {
    devGlobal.__algoruneDevUsers = new Map<string, StoredUserRecord>();
  }
  return devGlobal.__algoruneDevUsers;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function sha256Hex(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return bytesToHex(new Uint8Array(digest));
}

export async function hashPin(pin: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pin),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 100_000, hash: "SHA-256" },
    keyMaterial,
    256,
  );
  return `${bytesToHex(salt)}:${bytesToHex(new Uint8Array(bits))}`;
}

export async function verifyPin(pin: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(":");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return false;
  }
  const salt = hexToBytes(parts[0]);
  const expectedHex = parts[1];
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pin),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: salt.buffer as ArrayBuffer, iterations: 100_000, hash: "SHA-256" },
    keyMaterial,
    256,
  );
  return timingSafeEqual(bytesToHex(new Uint8Array(bits)), expectedHex);
}

export function generateSessionToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return bytesToHex(bytes);
}

export function setSessionCookie(event: H3Event, token: string): void {
  const isProd = process.env.NODE_ENV === "production";
  setCookie(event, SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: SESSION_MAX_AGE_SEC,
  });
}

export function clearSessionCookie(event: H3Event): void {
  deleteCookie(event, SESSION_COOKIE_NAME, { path: "/" });
}

export function getSessionTokenFromCookie(event: H3Event): string | null {
  return getCookie(event, SESSION_COOKIE_NAME) ?? null;
}

export function parseStoredProgress(rawJson: string): ProgressSave {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    const migrated = migrateProgress(parsed);
    if (migrated.ok) {
      return migrated.data;
    }
  } catch {
    // Fall through to default
  }
  return createDefaultProgressSave();
}

/**
 * Projects streak habit columns from a progress save.
 * `longest_streak` is monotonic: it never decreases when the player's streak resets.
 */
export function projectStreakColumns(
  progress: ProgressSave,
  previousLongest = 0,
): Pick<
  StoredUserRecord,
  "current_streak" | "longest_streak" | "streak_freezes" | "last_active_date"
> {
  return {
    current_streak: progress.streak.count,
    longest_streak: Math.max(
      previousLongest,
      progress.streak.longestStreak ?? 0,
      progress.streak.count,
    ),
    streak_freezes: progress.streak.freezes,
    last_active_date: progress.streak.lastPlayedDate ?? null,
  };
}

export function toCloudUserSummary(record: StoredUserRecord): CloudUserSummary {
  return {
    id: record.id,
    username: record.display_name,
    totalPoints: record.total_points,
    totalStars: record.total_stars,
    completedLevels: record.completed_levels,
    runicSealsCount: record.runic_seals_count,
    achievementsCount: record.achievements_count ?? 0,
    updatedAt: record.updated_at,
  };
}

export async function findUserByUsername(
  event: H3Event,
  username: string,
): Promise<StoredUserRecord | null> {
  const lower = username.trim().toLowerCase();
  const db = getD1(event);
  if (!db) {
    return getDevUsersMap().get(lower) ?? null;
  }
  return await db
    .prepare("SELECT * FROM users WHERE username_lower = ? LIMIT 1")
    .bind(lower)
    .first<StoredUserRecord>();
}

export async function findUserBySessionToken(
  event: H3Event,
  token: string,
): Promise<StoredUserRecord | null> {
  const tokenHash = await sha256Hex(token);
  const db = getD1(event);
  if (!db) {
    for (const user of getDevUsersMap().values()) {
      if (user.session_token_hash === tokenHash) {
        return user;
      }
    }
    return null;
  }
  return await db
    .prepare("SELECT * FROM users WHERE session_token_hash = ? LIMIT 1")
    .bind(tokenHash)
    .first<StoredUserRecord>();
}

function buildLevelScoreUpserts(
  db: D1DatabaseLike,
  userId: string,
  progress: ProgressSave,
): D1PreparedStatementLike[] {
  const stmts: D1PreparedStatementLike[] = [];
  for (const [levelKey, entry] of Object.entries(progress.levels)) {
    const levelId = Number(levelKey);
    if (!Number.isFinite(levelId) || levelId >= 90) {
      continue;
    }
    stmts.push(
      db
        .prepare(
          `INSERT INTO user_level_scores (
            user_id, level_id, stars, best_score, best_commands, best_steps, best_time_sec,
            runic_seals_json, seal_earned, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(user_id, level_id) DO UPDATE SET
            stars = excluded.stars,
            best_score = excluded.best_score,
            best_commands = excluded.best_commands,
            best_steps = excluded.best_steps,
            best_time_sec = excluded.best_time_sec,
            runic_seals_json = excluded.runic_seals_json,
            seal_earned = excluded.seal_earned,
            updated_at = excluded.updated_at`,
        )
        .bind(
          userId,
          levelId,
          entry.stars,
          Math.round(entry.bestScore),
          entry.bestCommands,
          entry.bestSteps,
          entry.bestTimeSec,
          JSON.stringify(entry.runicSeals ?? []),
          entry.sealEarned ?? null,
          entry.updatedAt,
        ),
    );
  }
  return stmts;
}

function buildAchievementUpserts(
  db: D1DatabaseLike,
  userId: string,
  progress: ProgressSave,
): D1PreparedStatementLike[] {
  const stmts: D1PreparedStatementLike[] = [];
  for (const item of progress.achievements ?? []) {
    stmts.push(
      db
        .prepare(
          `INSERT INTO user_achievements (user_id, badge_id, unlocked_at)
           VALUES (?, ?, ?)
           ON CONFLICT(user_id, badge_id) DO NOTHING`,
        )
        .bind(userId, item.id, item.unlockedAt),
    );
  }
  return stmts;
}

export async function createUserWithProgress(
  event: H3Event,
  params: {
    username: string;
    pin: string;
    progress: ProgressSave;
    sessionToken: string;
  },
): Promise<StoredUserRecord> {
  const now = new Date().toISOString();
  const displayName = params.username.trim();
  const lower = displayName.toLowerCase();
  const { achievements } = evaluateAchievements(params.progress, now);
  const normalizedProgress: ProgressSave = {
    ...params.progress,
    achievements,
  };
  const stats = computeProgressStats(normalizedProgress);
  const record: StoredUserRecord = {
    id: crypto.randomUUID(),
    username_lower: lower,
    display_name: displayName,
    pin_hash: await hashPin(params.pin),
    session_token_hash: await sha256Hex(params.sessionToken),
    total_points: stats.totalPoints,
    total_stars: stats.totalStars,
    completed_levels: stats.completedLevels,
    runic_seals_count: stats.runicSealsCount,
    achievements_count: achievements.length,
    ...projectStreakColumns(normalizedProgress),
    progress_json: JSON.stringify(normalizedProgress),
    created_at: now,
    updated_at: now,
  };

  const db = getD1(event);
  if (!db) {
    getDevUsersMap().set(lower, record);
    return record;
  }

  const insertUser = db
    .prepare(
      `INSERT INTO users (
        id, username_lower, display_name, pin_hash, session_token_hash,
        total_points, total_stars, completed_levels, runic_seals_count, achievements_count,
        current_streak, longest_streak, streak_freezes, last_active_date,
        progress_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      record.id,
      record.username_lower,
      record.display_name,
      record.pin_hash,
      record.session_token_hash,
      record.total_points,
      record.total_stars,
      record.completed_levels,
      record.runic_seals_count,
      record.achievements_count ?? 0,
      record.current_streak ?? 0,
      record.longest_streak ?? 0,
      record.streak_freezes ?? 0,
      record.last_active_date ?? null,
      record.progress_json,
      record.created_at,
      record.updated_at,
    );

  const scoreStmts = buildLevelScoreUpserts(db, record.id, normalizedProgress);
  const badgeStmts = buildAchievementUpserts(db, record.id, normalizedProgress);
  await db.batch([insertUser, ...scoreStmts, ...badgeStmts]);
  return record;
}

export async function mergeAndUpdateUserProgress(
  event: H3Event,
  user: StoredUserRecord,
  incomingProgress: ProgressSave,
  newSessionToken?: string,
): Promise<{ record: StoredUserRecord; mergedProgress: ProgressSave }> {
  const existingProgress = parseStoredProgress(user.progress_json);
  const mergedProgress = mergeProgressSaves(incomingProgress, existingProgress);
  const stats = computeProgressStats(mergedProgress);
  const now = new Date().toISOString();
  const sessionTokenHash = newSessionToken
    ? await sha256Hex(newSessionToken)
    : user.session_token_hash;

  const updated: StoredUserRecord = {
    ...user,
    session_token_hash: sessionTokenHash,
    total_points: stats.totalPoints,
    total_stars: stats.totalStars,
    completed_levels: stats.completedLevels,
    runic_seals_count: stats.runicSealsCount,
    achievements_count: mergedProgress.achievements?.length ?? 0,
    ...projectStreakColumns(mergedProgress, user.longest_streak ?? 0),
    progress_json: JSON.stringify(mergedProgress),
    updated_at: now,
  };

  const db = getD1(event);
  if (!db) {
    getDevUsersMap().set(updated.username_lower, updated);
    return { record: updated, mergedProgress };
  }

  const updateUser = db
    .prepare(
      `UPDATE users SET
        session_token_hash = ?,
        total_points = ?,
        total_stars = ?,
        completed_levels = ?,
        runic_seals_count = ?,
        achievements_count = ?,
        current_streak = ?,
        longest_streak = ?,
        streak_freezes = ?,
        last_active_date = ?,
        progress_json = ?,
        updated_at = ?
      WHERE id = ?`,
    )
    .bind(
      updated.session_token_hash,
      updated.total_points,
      updated.total_stars,
      updated.completed_levels,
      updated.runic_seals_count,
      updated.achievements_count ?? 0,
      updated.current_streak ?? 0,
      updated.longest_streak ?? 0,
      updated.streak_freezes ?? 0,
      updated.last_active_date ?? null,
      updated.progress_json,
      updated.updated_at,
      updated.id,
    );

  const scoreStmts = buildLevelScoreUpserts(db, updated.id, mergedProgress);
  const badgeStmts = buildAchievementUpserts(db, updated.id, mergedProgress);
  await db.batch([updateUser, ...scoreStmts, ...badgeStmts]);
  return { record: updated, mergedProgress };
}

export async function clearUserSessionInDb(event: H3Event, user: StoredUserRecord): Promise<void> {
  const db = getD1(event);
  if (!db) {
    const existing = getDevUsersMap().get(user.username_lower);
    if (existing) {
      existing.session_token_hash = null;
    }
    return;
  }
  await db.prepare("UPDATE users SET session_token_hash = NULL WHERE id = ?").bind(user.id).run();
}
