import type { ProgressRepository, TelemetryRepository } from "#shared/ports/storage.port";
import type { ProgressSave } from "#shared/schemas/progress.zod";
import type { TelemetryEvent } from "#shared/schemas/telemetry.zod";
import { LocalProgressRepository, LocalTelemetryRepository } from "./local-storage.adapter";

/**
 * Placeholder ViteHub adapter delegating to local storage until
 * `vitehub add kv/database` endpoints are enabled in Phase 5+.
 */
export class ViteHubProgressRepository implements ProgressRepository {
  private readonly fallback = new LocalProgressRepository();

  load(): Promise<ProgressSave | null> {
    return this.fallback.load();
  }

  save(data: ProgressSave): Promise<void> {
    return this.fallback.save(data);
  }

  clear(): Promise<void> {
    return this.fallback.clear();
  }
}

/**
 * Placeholder ViteHub telemetry adapter delegating to the local ring buffer
 * until remote telemetry ingestion is enabled in Phase 5+.
 */
export class ViteHubTelemetryRepository implements TelemetryRepository {
  private readonly fallback = new LocalTelemetryRepository();

  record(event: TelemetryEvent): Promise<void> {
    return this.fallback.record(event);
  }

  list(): Promise<TelemetryEvent[]> {
    return this.fallback.list();
  }

  clear(): Promise<void> {
    return this.fallback.clear();
  }
}
