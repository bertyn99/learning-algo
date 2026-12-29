import type { AchievementId } from "#shared/engine/achievements";
import type { CosmeticSlot } from "#shared/engine/milestones";
import type { ProgressRepository, TelemetryRepository } from "#shared/ports/storage.port";
import type { CloudUserSummary } from "#shared/schemas/cloudProgress.zod";
import type { BlackBoxMode } from "#shared/schemas/level.zod";
import type { DueEchoReview, MasteryRankSummary } from "#shared/engine/mastery";
import type {
  AchievementUnlock,
  ConceptId,
  DailyHistoryEntry,
  LevelProgress,
  ProgressSave,
} from "#shared/schemas/progress.zod";
import type { TelemetryEvent } from "#shared/schemas/telemetry.zod";
import type { BigOSeal, RunicSealKind, WorldId } from "~/types/game";
import { defineStore } from "pinia";
import { getClientScopeKey } from "~/utils/appScope";
import { evaluateAchievements } from "#shared/engine/achievements";
import { toLocalDateKey } from "#shared/engine/daily";
import {
  computeMasteryRank,
  getNextDueEchoReview,
  inferConceptForLevel,
  updateConceptMastery,
} from "#shared/engine/mastery";
import { COSMETIC_CATALOG, getMilestoneChestForLevel } from "#shared/engine/milestones";
import {
  hasProgressDiverged,
  mergeProgressSaves,
  pickBetterBigOSeal,
} from "#shared/engine/progressMerge";
import {
  CloudConnectResponseSchema,
  CloudMeResponseSchema,
  CloudSyncResponseSchema,
} from "#shared/schemas/cloudProgress.zod";
import { createDefaultProgressSave } from "#shared/schemas/progress.zod";
import { TelemetryEventSchema } from "#shared/schemas/telemetry.zod";
import { WORLD_LIST } from "~/data/worlds";

export interface CompletionAwards {
  newlyUnlockedBadges: AchievementId[];
  rankPromotion: {
    from: MasteryRankSummary["current"];
    to: MasteryRankSummary["current"];
  } | null;
  unlockedChestLevelId: number | null;
  streakFreezeConsumed: boolean;
}

export interface RecordCompletionInput {
  levelId: number;
  worldId?: WorldId;
  stars: 1 | 2 | 3;
  score: number;
  commands: number;
  steps: number;
  timeSec: number;
  runicSeals?: RunicSealKind[];
  sealEarned?: BigOSeal;
}

export type TrackEventInput =
  | {
      type: "level_start";
      levelId: number;
      worldId?: WorldId;
      attempt?: number;
      timestamp?: string;
    }
  | {
      type: "level_fail";
      levelId: number;
      worldId?: WorldId;
      reason?: string;
      commandsUsed?: number;
      attempt?: number;
      timestamp?: string;
    }
  | {
      type: "level_complete";
      levelId: number;
      worldId?: WorldId;
      stars?: number;
      score?: number;
      commandsUsed?: number;
      sealsEarned?: number;
      attempt?: number;
      timestamp?: string;
    }
  | {
      type: "oracle_result";
      levelId: number;
      worldId?: WorldId;
      passed: boolean;
      casesTotal: number;
      earnedBigO?: string;
      attempt?: number;
      timestamp?: string;
    };

const MAX_MEMORY_TELEMETRY_EVENTS = 100;

class MemoryProgressRepository implements ProgressRepository {
  private data: ProgressSave = createDefaultProgressSave();

  async load(): Promise<ProgressSave | null> {
    return JSON.parse(JSON.stringify(this.data)) as ProgressSave;
  }

  async save(data: ProgressSave): Promise<void> {
    this.data = JSON.parse(JSON.stringify(data)) as ProgressSave;
  }

  async clear(): Promise<void> {
    this.data = createDefaultProgressSave();
  }
}

class MemoryTelemetryRepository implements TelemetryRepository {
  private events: TelemetryEvent[] = [];

  async record(event: TelemetryEvent): Promise<void> {
    this.events = [...this.events, event].slice(-MAX_MEMORY_TELEMETRY_EVENTS);
  }

  async list(): Promise<TelemetryEvent[]> {
    return [...this.events];
  }

  async clear(): Promise<void> {
    this.events = [];
  }
}

const fallbackProgressRepos = new WeakMap<object, ProgressRepository>();
const fallbackTelemetryRepos = new WeakMap<object, TelemetryRepository>();
const inFlightLoads = new WeakMap<object, Promise<ProgressSave>>();
const inFlightCloudChecks = new WeakMap<object, Promise<void>>();

function getScopeKey(): object {
  return getClientScopeKey();
}

function getProgressRepo(): ProgressRepository {
  if (typeof tryUseNuxtApp === "function") {
    try {
      const nuxtApp = tryUseNuxtApp();
      if (nuxtApp && "$progressRepo" in nuxtApp && nuxtApp.$progressRepo) {
        return nuxtApp.$progressRepo as ProgressRepository;
      }
    } catch {
      // Fallback when called outside Nuxt setup context
    }
  }
  const key = getScopeKey();
  let repo = fallbackProgressRepos.get(key);
  if (!repo) {
    repo = new MemoryProgressRepository();
    fallbackProgressRepos.set(key, repo);
  }
  return repo;
}

function getTelemetryRepo(): TelemetryRepository {
  if (typeof tryUseNuxtApp === "function") {
    try {
      const nuxtApp = tryUseNuxtApp();
      if (nuxtApp && "$telemetryRepo" in nuxtApp && nuxtApp.$telemetryRepo) {
        return nuxtApp.$telemetryRepo as TelemetryRepository;
      }
    } catch {
      // Fallback when called outside Nuxt setup context
    }
  }
  const key = getScopeKey();
  let repo = fallbackTelemetryRepos.get(key);
  if (!repo) {
    repo = new MemoryTelemetryRepository();
    fallbackTelemetryRepos.set(key, repo);
  }
  return repo;
}

const pickBetterSeal = pickBetterBigOSeal;

function parseUtcDayMs(dateKey: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return Date.UTC(year, month - 1, day);
}

function calendarDayDiff(fromKey: string, toKey: string): number | null {
  const fromMs = parseUtcDayMs(fromKey);
  const toMs = parseUtcDayMs(toKey);
  if (fromMs === null || toMs === null) {
    return null;
  }
  return Math.round((toMs - fromMs) / 86_400_000);
}

export const useProgressStore = defineStore("progress", {
  state: () => ({
    saveData: createDefaultProgressSave() as ProgressSave,
    loaded: false,
    newerVersionBlocked: false,
    attemptsByLevel: {} as Record<number, number>,
    cloudUser: null as CloudUserSummary | null,
    cloudSyncStatus: "idle" as "idle" | "syncing" | "synced" | "error",
    cloudChecked: false,
    pendingCloudSync: false,
    recentBadgeUnlocks: [] as AchievementId[],
    lastCompletionAwards: null as CompletionAwards | null,
  }),

  getters: {
    getLevelProgress:
      (state) =>
      (levelId: number): LevelProgress | undefined => {
        return state.saveData.levels[String(levelId)];
      },

    attemptsForLevel:
      (state) =>
      (levelId: number): number => {
        return state.attemptsByLevel[levelId] ?? 0;
      },

    unlockedAchievements: (state): AchievementUnlock[] => {
      return state.saveData.achievements ?? [];
    },

    masteryRank: (state): MasteryRankSummary => {
      return computeMasteryRank(state.saveData);
    },

    dueEchoReview:
      (state) =>
      (todayKey: string = toLocalDateKey()): DueEchoReview | null => {
        return getNextDueEchoReview(state.saveData, todayKey);
      },
  },

  actions: {
    async load(): Promise<ProgressSave> {
      const key = getScopeKey();
      const existing = inFlightLoads.get(key);
      if (existing) {
        return existing;
      }
      const promise = (async () => {
        const loaded = await getProgressRepo().load();
        if (loaded === null) {
          this.newerVersionBlocked = true;
        } else {
          this.newerVersionBlocked = false;
          const { achievements } = evaluateAchievements(loaded);
          this.saveData = {
            ...loaded,
            achievements,
          };
        }
        this.loaded = true;
        return this.saveData;
      })().finally(() => {
        inFlightLoads.delete(key);
      });
      inFlightLoads.set(key, promise);
      return promise;
    },

    async save(): Promise<void> {
      if (this.newerVersionBlocked) {
        return;
      }
      await getProgressRepo().save(this.saveData);
    },

    ensureDailySalt(): string {
      if (this.saveData.dailySalt) {
        return this.saveData.dailySalt;
      }
      const generated =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID().slice(0, 12)
          : `salt-${Math.random().toString(36).slice(2, 10)}`;
      this.saveData.dailySalt = generated;
      void this.save();
      return generated;
    },

    async finalizeCompletion(
      now: Date,
      nowIso: string,
      context?: {
        prevRank?: MasteryRankSummary["current"];
        unlockedChestLevelId?: number | null;
      },
    ): Promise<CompletionAwards> {
      const today = toLocalDateKey(now);
      const prevStreak = this.saveData.streak;
      const prevLongest = prevStreak.longestStreak ?? prevStreak.count;
      const lastPlayed = prevStreak.lastPlayedDate;
      let streakFreezeConsumed = false;
      if (!lastPlayed) {
        const nextCount = prevStreak.count + 1;
        this.saveData.streak = {
          ...prevStreak,
          count: nextCount,
          longestStreak: Math.max(prevLongest, nextCount),
          lastPlayedDate: today,
        };
      } else {
        const diff = calendarDayDiff(lastPlayed, today);
        if (diff === 1) {
          const nextCount = prevStreak.count + 1;
          this.saveData.streak = {
            ...prevStreak,
            count: nextCount,
            longestStreak: Math.max(prevLongest, nextCount),
            lastPlayedDate: today,
          };
        } else if (diff === 2 && prevStreak.freezes > 0) {
          streakFreezeConsumed = true;
          const nextCount = prevStreak.count + 1;
          this.saveData.streak = {
            ...prevStreak,
            count: nextCount,
            longestStreak: Math.max(prevLongest, nextCount),
            freezes: prevStreak.freezes - 1,
            lastPlayedDate: today,
          };
        } else if (diff !== null && diff > 1) {
          this.saveData.streak = {
            ...prevStreak,
            count: 1,
            longestStreak: Math.max(prevLongest, 1),
            lastPlayedDate: today,
          };
        }
      }

      const { achievements, newlyUnlocked } = evaluateAchievements(this.saveData, nowIso);
      this.saveData.achievements = achievements;
      if (newlyUnlocked.length > 0) {
        this.recentBadgeUnlocks = [...this.recentBadgeUnlocks, ...newlyUnlocked];
      }

      const nextRank = computeMasteryRank(this.saveData).current;
      const rankPromotion =
        context?.prevRank && nextRank.tier > context.prevRank.tier
          ? { from: context.prevRank, to: nextRank }
          : null;

      const awards: CompletionAwards = {
        newlyUnlockedBadges: newlyUnlocked,
        rankPromotion,
        unlockedChestLevelId: context?.unlockedChestLevelId ?? null,
        streakFreezeConsumed,
      };
      this.lastCompletionAwards = awards;

      await this.persistAndSync();
      return awards;
    },

    async persistAndSync(): Promise<void> {
      await this.save();
      if (this.cloudUser) {
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
          this.pendingCloudSync = true;
        } else {
          void this.syncCloud();
        }
      }
    },

    applyConceptOutcome(conceptId: ConceptId, outcome: "win" | "fail", todayKey: string): void {
      this.saveData.conceptMastery = {
        ...this.saveData.conceptMastery,
        [conceptId]: updateConceptMastery(
          this.saveData.conceptMastery?.[conceptId],
          outcome,
          todayKey,
        ),
      };
    },

    async recordDailyCompletion(input: {
      dateKey: string;
      mode: BlackBoxMode;
      stars: 1 | 2 | 3;
      score: number;
      commands: number;
      steps: number;
      probesUsed: number;
      runicSeals?: RunicSealKind[];
      sealEarned?: BigOSeal;
    }): Promise<DailyHistoryEntry> {
      if (!this.loaded) {
        await this.load();
      }
      const prevRank = computeMasteryRank(this.saveData).current;
      const now = new Date();
      const nowIso = now.toISOString();
      const prev = this.saveData.dailyHistory?.[input.dateKey];
      const bestSeal = pickBetterSeal(prev?.sealEarned, input.sealEarned);
      const entry: DailyHistoryEntry = {
        mode: input.mode,
        stars: prev ? (Math.max(prev.stars, input.stars) as 1 | 2 | 3) : input.stars,
        score: prev ? Math.max(prev.score, Math.round(input.score)) : Math.round(input.score),
        commands: prev ? Math.min(prev.commands, input.commands) : input.commands,
        steps: prev ? Math.min(prev.steps, input.steps) : input.steps,
        probesUsed: prev ? Math.min(prev.probesUsed, input.probesUsed) : input.probesUsed,
        runicSeals: Array.from(new Set([...(prev?.runicSeals ?? []), ...(input.runicSeals ?? [])])),
        ...(bestSeal ? { sealEarned: bestSeal } : {}),
        completedAt: nowIso,
      };
      this.saveData.dailyHistory = {
        ...this.saveData.dailyHistory,
        [input.dateKey]: entry,
      };

      const conceptId = inferConceptForLevel({ blackBoxMode: input.mode });
      this.applyConceptOutcome(conceptId, "win", toLocalDateKey(now));

      await this.finalizeCompletion(now, nowIso, { prevRank });
      return entry;
    },

    async recordEchoCompletion(input: { dateKey?: string; conceptId: ConceptId }): Promise<void> {
      if (!this.loaded) {
        await this.load();
      }
      const prevRank = computeMasteryRank(this.saveData).current;
      const now = new Date();
      const nowIso = now.toISOString();
      const todayKey = toLocalDateKey(now);
      const prevCleared = this.saveData.echoHistory?.[todayKey] ?? [];
      this.saveData.echoHistory = {
        ...this.saveData.echoHistory,
        [todayKey]: Array.from(new Set([...prevCleared, input.conceptId])),
      };
      this.applyConceptOutcome(input.conceptId, "win", todayKey);
      await this.finalizeCompletion(now, nowIso, { prevRank });
    },

    async recordConceptOutcome(conceptId: ConceptId, outcome: "win" | "fail"): Promise<void> {
      if (!this.loaded) {
        await this.load();
      }
      this.applyConceptOutcome(conceptId, outcome, toLocalDateKey(new Date()));
      await this.persistAndSync();
    },

    async updateIntroTour(patch: {
      completed?: boolean;
      step?: number;
      sync?: boolean;
    }): Promise<void> {
      if (!this.loaded) {
        await this.load();
      }
      const prev = this.saveData.introTour;
      const nowIso = new Date().toISOString();
      this.saveData.introTour = {
        completed: patch.completed ?? prev?.completed ?? false,
        step: patch.step ?? prev?.step ?? 0,
        updatedAt: nowIso,
      };
      if (patch.sync === false) {
        await this.save();
        return;
      }
      await this.persistAndSync();
    },

    async recordCompletion(input: RecordCompletionInput): Promise<LevelProgress> {
      if (!this.loaded) {
        await this.load();
      }

      const prevRank = computeMasteryRank(this.saveData).current;
      const key = String(input.levelId);
      const prev = this.saveData.levels[key];
      const now = new Date();
      const nowIso = now.toISOString();
      const bestSeal = pickBetterSeal(prev?.sealEarned, input.sealEarned);
      const mergedRunicSeals = Array.from(
        new Set([...(prev?.runicSeals ?? []), ...(input.runicSeals ?? [])]),
      );

      const nextProgress: LevelProgress = {
        stars: prev ? (Math.max(prev.stars, input.stars) as 1 | 2 | 3) : input.stars,
        bestScore: prev
          ? Math.max(prev.bestScore, Math.round(input.score))
          : Math.round(input.score),
        bestCommands: prev ? Math.min(prev.bestCommands, input.commands) : input.commands,
        bestSteps: prev ? Math.min(prev.bestSteps, input.steps) : input.steps,
        bestTimeSec: prev ? Math.min(prev.bestTimeSec, input.timeSec) : input.timeSec,
        runicSeals: mergedRunicSeals,
        ...(bestSeal ? { sealEarned: bestSeal } : {}),
        updatedAt: nowIso,
      };

      const isFirstCompletion = !prev;
      this.saveData.levels[key] = nextProgress;

      if (input.worldId) {
        const currentWorld = this.saveData.worlds[input.worldId] ?? {
          unlocked: true,
          completedLevels: 0,
        };
        const nextCompleted = isFirstCompletion
          ? currentWorld.completedLevels + 1
          : currentWorld.completedLevels;
        this.saveData.worlds[input.worldId] = {
          unlocked: true,
          completedLevels: nextCompleted,
        };

        // Unlock the next world in sequence when a campaign world's 6 levels (or boss level) are completed
        const worldIdx = WORLD_LIST.findIndex((w) => w.id === input.worldId);
        const nextWorld = worldIdx >= 0 ? WORLD_LIST[worldIdx + 1] : undefined;
        if (nextWorld && (nextCompleted >= 6 || input.levelId === (worldIdx + 1) * 6)) {
          const existingNext = this.saveData.worlds[nextWorld.id];
          this.saveData.worlds[nextWorld.id] = {
            unlocked: true,
            completedLevels: existingNext?.completedLevels ?? 0,
          };
        }
      }

      const conceptId = inferConceptForLevel({
        levelId: input.levelId,
        worldId: input.worldId,
      });
      this.applyConceptOutcome(conceptId, "win", toLocalDateKey(now));

      const chest = getMilestoneChestForLevel(input.levelId);
      const unlockedChestLevelId =
        chest && !this.saveData.claimedChests.includes(chest.levelId) ? chest.levelId : null;
      await this.finalizeCompletion(now, nowIso, { prevRank, unlockedChestLevelId });
      return nextProgress;
    },

    consumeRecentBadgeUnlocks(): AchievementId[] {
      const copy = [...this.recentBadgeUnlocks];
      this.recentBadgeUnlocks = [];
      return copy;
    },

    consumeLastCompletionAwards(): CompletionAwards | null {
      const copy = this.lastCompletionAwards;
      this.lastCompletionAwards = null;
      return copy;
    },

    async claimMilestoneChest(
      levelId: number,
    ): Promise<{ ok: true; cosmeticId: string; freezesGranted: number } | { ok: false }> {
      if (!this.loaded) {
        await this.load();
      }
      const chest = getMilestoneChestForLevel(levelId);
      if (!chest) {
        return { ok: false };
      }
      if (!this.saveData.levels[String(levelId)]) {
        return { ok: false };
      }
      if (this.saveData.claimedChests.includes(levelId)) {
        return { ok: false };
      }

      this.saveData.claimedChests = [...this.saveData.claimedChests, levelId].sort((a, b) => a - b);
      if (!this.saveData.unlockedCosmetics.includes(chest.cosmeticId)) {
        this.saveData.unlockedCosmetics = [...this.saveData.unlockedCosmetics, chest.cosmeticId];
      }
      this.saveData.streak = {
        ...this.saveData.streak,
        freezes: this.saveData.streak.freezes + chest.freezesGranted,
      };

      const cosmetic = COSMETIC_CATALOG[chest.cosmeticId];
      if (cosmetic && !this.saveData.equippedCosmetics?.[cosmetic.slot]) {
        this.saveData.equippedCosmetics = {
          ...this.saveData.equippedCosmetics,
          [cosmetic.slot]: cosmetic.id,
        };
      }

      await this.persistAndSync();
      return { ok: true, cosmeticId: chest.cosmeticId, freezesGranted: chest.freezesGranted };
    },

    async equipCosmetic(slot: CosmeticSlot, cosmeticId: string | undefined): Promise<void> {
      if (!this.loaded) {
        await this.load();
      }
      if (cosmeticId && !this.saveData.unlockedCosmetics.includes(cosmeticId)) {
        return;
      }
      const next = { ...this.saveData.equippedCosmetics, updatedAt: new Date().toISOString() };
      if (cosmeticId) {
        next[slot] = cosmeticId;
      } else {
        delete next[slot];
      }
      this.saveData.equippedCosmetics = next;
      await this.persistAndSync();
    },

    async checkCloudSession(): Promise<void> {
      if (typeof window === "undefined") {
        return;
      }
      const key = getScopeKey();
      const existing = inFlightCloudChecks.get(key);
      if (existing) {
        return existing;
      }
      const promise = (async () => {
        if (!this.loaded) {
          await this.load();
        }
        try {
          const res = await fetch("/api/progress/me", { credentials: "same-origin" });
          if (!res.ok) {
            this.cloudChecked = true;
            return;
          }
          const json: unknown = await res.json();
          const parsed = CloudMeResponseSchema.safeParse(json);
          if (!parsed.success || !parsed.data.connected) {
            this.cloudUser = null;
            this.cloudChecked = true;
            return;
          }
          const merged = mergeProgressSaves(this.saveData, parsed.data.progress);
          const localHadMore = hasProgressDiverged(merged, parsed.data.progress);
          this.saveData = merged;
          this.cloudUser = parsed.data.user;
          this.cloudSyncStatus = localHadMore ? "syncing" : "synced";
          this.cloudChecked = true;
          await this.save();
          if (localHadMore) {
            void this.syncCloud();
          }
        } catch {
          this.cloudChecked = true;
        }
      })().finally(() => {
        inFlightCloudChecks.delete(key);
      });
      inFlightCloudChecks.set(key, promise);
      return promise;
    },

    async connectCloud(
      username: string,
      pin: string,
    ): Promise<
      | { ok: true; created: boolean; user: CloudUserSummary }
      | { ok: false; errorCode: "INVALID_PIN" | "INVALID_CREDENTIALS" | "NETWORK" }
    > {
      if (!this.loaded) {
        await this.load();
      }
      this.cloudSyncStatus = "syncing";
      try {
        const res = await fetch("/api/progress/connect", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username,
            pin,
            localProgress: this.saveData,
          }),
        });
        if (res.status === 401) {
          this.cloudSyncStatus = "idle";
          return { ok: false, errorCode: "INVALID_PIN" };
        }
        if (res.status === 400) {
          this.cloudSyncStatus = "idle";
          return { ok: false, errorCode: "INVALID_CREDENTIALS" };
        }
        if (!res.ok) {
          this.cloudSyncStatus = "error";
          return { ok: false, errorCode: "NETWORK" };
        }
        const json: unknown = await res.json();
        const parsed = CloudConnectResponseSchema.safeParse(json);
        if (!parsed.success) {
          this.cloudSyncStatus = "error";
          return { ok: false, errorCode: "NETWORK" };
        }
        this.saveData = parsed.data.progress;
        this.cloudUser = parsed.data.user;
        this.cloudSyncStatus = "synced";
        this.cloudChecked = true;
        await this.save();
        return { ok: true, created: parsed.data.created, user: parsed.data.user };
      } catch {
        this.cloudSyncStatus = "error";
        return { ok: false, errorCode: "NETWORK" };
      }
    },

    async syncCloud(): Promise<boolean> {
      if (!this.cloudUser || typeof window === "undefined") {
        return false;
      }
      this.cloudSyncStatus = "syncing";
      try {
        const res = await fetch("/api/progress/sync", {
          method: "PUT",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ progress: this.saveData }),
        });
        if (res.status === 401) {
          this.cloudUser = null;
          this.cloudSyncStatus = "idle";
          return false;
        }
        if (!res.ok) {
          this.cloudSyncStatus = "error";
          this.pendingCloudSync = true;
          return false;
        }
        const json: unknown = await res.json();
        const parsed = CloudSyncResponseSchema.safeParse(json);
        if (!parsed.success) {
          this.cloudSyncStatus = "error";
          this.pendingCloudSync = true;
          return false;
        }
        // Merge instead of overwriting so completions recorded while PUT was in flight are never lost
        this.saveData = mergeProgressSaves(this.saveData, parsed.data.progress);
        this.cloudUser = parsed.data.user;
        this.cloudSyncStatus = "synced";
        this.pendingCloudSync = false;
        await this.save();
        return true;
      } catch {
        this.cloudSyncStatus = "error";
        this.pendingCloudSync = true;
        return false;
      }
    },

    async disconnectCloud(): Promise<void> {
      try {
        await fetch("/api/progress/disconnect", {
          method: "POST",
          credentials: "same-origin",
        });
      } catch {
        // Clear client state even if offline
      }
      this.cloudUser = null;
      this.cloudSyncStatus = "idle";
    },

    async trackEvent(input: TrackEventInput): Promise<void> {
      if (input.type === "level_start") {
        this.attemptsByLevel[input.levelId] = (this.attemptsByLevel[input.levelId] ?? 0) + 1;
      }

      const attempt = input.attempt ?? Math.max(1, this.attemptsByLevel[input.levelId] ?? 1);
      const rawEvent: TelemetryEvent = {
        ...input,
        attempt,
        timestamp: input.timestamp ?? new Date().toISOString(),
      };

      const parsed = TelemetryEventSchema.safeParse(rawEvent);
      if (!parsed.success) {
        return;
      }

      await getTelemetryRepo().record(parsed.data);
    },

    async clear(): Promise<void> {
      this.saveData = createDefaultProgressSave();
      this.attemptsByLevel = {};
      this.loaded = false;
      this.newerVersionBlocked = false;
      this.recentBadgeUnlocks = [];
      this.lastCompletionAwards = null;
      await getProgressRepo().clear();
      await getTelemetryRepo().clear();
    },
  },
});
