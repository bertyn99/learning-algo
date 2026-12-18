import type { ProgressSave } from "../schemas/progress.zod";
import type { TelemetryEvent } from "../schemas/telemetry.zod";

export interface ProgressRepository {
  load: () => Promise<ProgressSave | null>;
  save: (data: ProgressSave) => Promise<void>;
  clear: () => Promise<void>;
}

export interface TelemetryRepository {
  record: (event: TelemetryEvent) => Promise<void>;
  list: () => Promise<TelemetryEvent[]>;
  clear: () => Promise<void>;
}
