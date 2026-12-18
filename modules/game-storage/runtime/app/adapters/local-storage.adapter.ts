import type { ProgressRepository, TelemetryRepository } from "#shared/ports/storage.port";
import type { ProgressSave } from "#shared/schemas/progress.zod";
import type { TelemetryEvent } from "#shared/schemas/telemetry.zod";
import { createDefaultProgressSave, migrateProgress } from "#shared/schemas/progress.zod";
import { TelemetryEventSchema } from "#shared/schemas/telemetry.zod";

export const PRIMARY_KEY = "logicbot_save";
export const BACKUP_KEY = "logicbot_save_bak";
export const TELEMETRY_KEY = "logicbot_telemetry";
export const MAX_TELEMETRY_EVENTS = 100;

function getStorage(): Storage | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function tryReadAndMigrate(raw: string | null) {
  if (!raw) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return migrateProgress(parsed);
  } catch {
    return { ok: false as const, reason: "invalid" as const };
  }
}

export class LocalProgressRepository implements ProgressRepository {
  async load(): Promise<ProgressSave | null> {
    const storage = getStorage();
    if (!storage) {
      return createDefaultProgressSave();
    }

    const primaryRaw = storage.getItem(PRIMARY_KEY);
    const primaryResult = tryReadAndMigrate(primaryRaw);

    if (primaryResult) {
      if (primaryResult.ok) {
        return primaryResult.data;
      }
      if (primaryResult.reason === "newer_version") {
        console.warn(
          "[logicbot-game-storage] Refusing to overwrite newer save version in primary storage.",
        );
        return null;
      }
    }

    const backupRaw = storage.getItem(BACKUP_KEY);
    const backupResult = tryReadAndMigrate(backupRaw);

    if (backupResult) {
      if (backupResult.ok) {
        return backupResult.data;
      }
      if (backupResult.reason === "newer_version") {
        console.warn(
          "[logicbot-game-storage] Refusing to overwrite newer save version in backup storage.",
        );
        return null;
      }
    }

    return createDefaultProgressSave();
  }

  async save(data: ProgressSave): Promise<void> {
    const validated = migrateProgress(data);
    if (!validated.ok) {
      console.warn(
        "[logicbot-game-storage] Refusing to persist invalid progress payload:",
        validated.reason,
      );
      return;
    }

    const storage = getStorage();
    if (!storage) {
      return;
    }

    // Never overwrite a newer save version in primary or backup storage
    const existingRaw = storage.getItem(PRIMARY_KEY);
    const existingResult = tryReadAndMigrate(existingRaw);
    const backupRaw = storage.getItem(BACKUP_KEY);
    const backupResult = tryReadAndMigrate(backupRaw);

    if (
      (existingResult && !existingResult.ok && existingResult.reason === "newer_version") ||
      (!existingRaw && backupResult && !backupResult.ok && backupResult.reason === "newer_version")
    ) {
      console.warn("[logicbot-game-storage] Refusing to overwrite newer save version in storage.");
      return;
    }

    // Preserve previous valid save as backup before overwriting primary key
    if (existingRaw && existingResult?.ok) {
      try {
        storage.setItem(BACKUP_KEY, existingRaw);
      } catch (err) {
        console.warn("[logicbot-game-storage] Failed to write backup save (storage quota):", err);
      }
    }

    try {
      storage.setItem(PRIMARY_KEY, JSON.stringify(validated.data));
    } catch (err) {
      console.warn(
        "[logicbot-game-storage] Failed to persist progress save (QuotaExceededError or storage unavailable):",
        err,
      );
    }
  }

  async clear(): Promise<void> {
    const storage = getStorage();
    if (!storage) {
      return;
    }
    try {
      storage.removeItem(PRIMARY_KEY);
      storage.removeItem(BACKUP_KEY);
    } catch (err) {
      console.warn("[logicbot-game-storage] Failed to clear progress storage:", err);
    }
  }

  async exportJson(): Promise<string> {
    const current = (await this.load()) ?? createDefaultProgressSave();
    return JSON.stringify(current, null, 2);
  }

  async importJson(json: string): Promise<ProgressSave | null> {
    const result = tryReadAndMigrate(json);
    if (!result || !result.ok) {
      return null;
    }
    await this.save(result.data);
    return result.data;
  }
}

export class LocalTelemetryRepository implements TelemetryRepository {
  async record(event: TelemetryEvent): Promise<void> {
    const parsed = TelemetryEventSchema.safeParse(event);
    if (!parsed.success) {
      console.warn(
        "[logicbot-game-storage] Dropping invalid telemetry event:",
        parsed.error.message,
      );
      return;
    }

    const storage = getStorage();
    if (!storage) {
      return;
    }

    const current = await this.list();
    const next = [...current, parsed.data].slice(-MAX_TELEMETRY_EVENTS);

    try {
      storage.setItem(TELEMETRY_KEY, JSON.stringify(next));
    } catch (err) {
      console.warn("[logicbot-game-storage] Failed to persist telemetry ring buffer:", err);
    }
  }

  async list(): Promise<TelemetryEvent[]> {
    const storage = getStorage();
    if (!storage) {
      return [];
    }

    const raw = storage.getItem(TELEMETRY_KEY);
    if (!raw) {
      return [];
    }

    try {
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return [];
      }
      const events: TelemetryEvent[] = [];
      for (const item of parsed) {
        const result = TelemetryEventSchema.safeParse(item);
        if (result.success) {
          events.push(result.data);
        }
      }
      return events.slice(-MAX_TELEMETRY_EVENTS);
    } catch {
      return [];
    }
  }

  async clear(): Promise<void> {
    const storage = getStorage();
    if (!storage) {
      return;
    }
    try {
      storage.removeItem(TELEMETRY_KEY);
    } catch (err) {
      console.warn("[logicbot-game-storage] Failed to clear telemetry storage:", err);
    }
  }
}
