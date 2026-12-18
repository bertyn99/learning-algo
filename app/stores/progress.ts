import type { ProgressRepository, TelemetryRepository } from "#shared/ports/storage.port";
import type { LevelProgress, ProgressSave } from "#shared/schemas/progress.zod";
import type { TelemetryEvent } from "#shared/schemas/telemetry.zod";
import type { BigOSeal, WorldId } from "~/types/game";
import { defineStore } from "pinia";
import { createDefaultProgressSave } from "#shared/schemas/progress.zod";
import { TelemetryEventSchema } from "#shared/schemas/telemetry.zod";

export interface RecordCompletionInput {
  levelId: number;
  worldId?: WorldId;
  stars: 1 | 2 | 3;
  score: number;
  commands: number;
  steps: number;
  timeSec: number;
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
      attempt?: number;
      timestamp?: string;
    }
  | {
      type: "level_complete";
      levelId: number;
      worldId?: WorldId;
      stars?: number;
      score?: number;
      attempt?: number;
      timestamp?: string;
    };

const SEAL_RANK: Record<BigOSeal, number> = {
  "O(1)": 4,
  "O(log n)": 3,
  "O(n)": 2,
  "O(n^2)": 1,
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

let fallbackProgressRepo: ProgressRepository | null = null;
let fallbackTelemetryRepo: TelemetryRepository | null = null;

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
  if (!fallbackProgressRepo) {
    fallbackProgressRepo = new MemoryProgressRepository();
  }
  return fallbackProgressRepo;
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
  if (!fallbackTelemetryRepo) {
    fallbackTelemetryRepo = new MemoryTelemetryRepository();
  }
  return fallbackTelemetryRepo;
}

function pickBetterSeal(
  existing: BigOSeal | undefined,
  incoming: BigOSeal | undefined,
): BigOSeal | undefined {
  if (!incoming) {
    return existing;
  }
  if (!existing) {
    return incoming;
  }
  return SEAL_RANK[incoming] >= SEAL_RANK[existing] ? incoming : existing;
}

function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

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
  },

  actions: {
    async load(): Promise<ProgressSave> {
      const loaded = await getProgressRepo().load();
      if (loaded === null) {
        this.newerVersionBlocked = true;
      } else {
        this.newerVersionBlocked = false;
        this.saveData = loaded;
      }
      this.loaded = true;
      return this.saveData;
    },

    async save(): Promise<void> {
      if (this.newerVersionBlocked) {
        return;
      }
      await getProgressRepo().save(this.saveData);
    },

    async recordCompletion(input: RecordCompletionInput): Promise<LevelProgress> {
      if (!this.loaded) {
        await this.load();
      }

      const key = String(input.levelId);
      const prev = this.saveData.levels[key];
      const now = new Date();
      const nowIso = now.toISOString();
      const bestSeal = pickBetterSeal(prev?.sealEarned, input.sealEarned);

      const nextProgress: LevelProgress = {
        stars: prev ? (Math.max(prev.stars, input.stars) as 1 | 2 | 3) : input.stars,
        bestScore: prev
          ? Math.max(prev.bestScore, Math.round(input.score))
          : Math.round(input.score),
        bestCommands: prev ? Math.min(prev.bestCommands, input.commands) : input.commands,
        bestSteps: prev ? Math.min(prev.bestSteps, input.steps) : input.steps,
        bestTimeSec: prev ? Math.min(prev.bestTimeSec, input.timeSec) : input.timeSec,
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
        this.saveData.worlds[input.worldId] = {
          unlocked: true,
          completedLevels: isFirstCompletion
            ? currentWorld.completedLevels + 1
            : currentWorld.completedLevels,
        };
      }

      const today = toLocalDateKey(now);
      const prevStreak = this.saveData.streak;
      const lastPlayed = prevStreak.lastPlayedDate;

      if (!lastPlayed) {
        this.saveData.streak = {
          ...prevStreak,
          count: prevStreak.count + 1,
          lastPlayedDate: today,
        };
      } else {
        const diff = calendarDayDiff(lastPlayed, today);
        if (diff === 1) {
          this.saveData.streak = {
            ...prevStreak,
            count: prevStreak.count + 1,
            lastPlayedDate: today,
          };
        } else if (diff === 2 && prevStreak.freezes > 0) {
          this.saveData.streak = {
            ...prevStreak,
            count: prevStreak.count + 1,
            freezes: prevStreak.freezes - 1,
            lastPlayedDate: today,
          };
        } else if (diff !== 0) {
          this.saveData.streak = {
            ...prevStreak,
            count: 1,
            lastPlayedDate: today,
          };
        }
      }

      await this.save();
      return nextProgress;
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
      await getProgressRepo().clear();
      await getTelemetryRepo().clear();
    },
  },
});
