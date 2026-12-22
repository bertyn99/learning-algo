import type { TelemetryRepository } from "#shared/ports/storage.port";
import type { TelemetryEvent } from "#shared/schemas/telemetry.zod";

export type UmamiDataValue = string | number | boolean;

export interface UmamiPayload {
  name: string;
  data: Record<string, UmamiDataValue>;
}

export type UmamiTrackFn = (name: string, data: Record<string, UmamiDataValue>) => void;

/**
 * Maps a validated gameplay telemetry event to a flat, PII-free Umami custom event.
 * Only numeric ids, outcomes and counters are forwarded: no usernames, no spoken
 * input, no free text, no client timestamps (Umami timestamps events itself).
 */
export function toUmamiPayload(event: TelemetryEvent): UmamiPayload {
  const data: Record<string, UmamiDataValue> = {
    level_id: event.levelId,
    attempt: event.attempt,
  };
  if (event.worldId) {
    data.world_id = event.worldId;
  }

  switch (event.type) {
    case "level_fail":
      if (event.reason) data.reason = event.reason;
      if (event.commandsUsed !== undefined) data.commands_used = event.commandsUsed;
      break;
    case "level_complete":
      if (event.stars !== undefined) data.stars = event.stars;
      if (event.score !== undefined) data.score = event.score;
      if (event.commandsUsed !== undefined) data.commands_used = event.commandsUsed;
      if (event.sealsEarned !== undefined) data.seals_earned = event.sealsEarned;
      break;
    case "oracle_result":
      data.passed = event.passed;
      data.cases_total = event.casesTotal;
      if (event.earnedBigO) data.earned_big_o = event.earnedBigO;
      break;
    default:
      break;
  }

  return { name: event.type, data };
}

/**
 * Decorator over any `TelemetryRepository` that mirrors events to Umami.
 * The inner repository stays the source of truth (local ring buffer), and Umami
 * failures never reach gameplay code.
 */
export class UmamiTelemetryRepository implements TelemetryRepository {
  constructor(
    private readonly inner: TelemetryRepository,
    private readonly track: UmamiTrackFn,
  ) {}

  async record(event: TelemetryEvent): Promise<void> {
    await this.inner.record(event);
    try {
      const { name, data } = toUmamiPayload(event);
      this.track(name, data);
    } catch {
      // Analytics must never break the game loop (ad-blockers, offline, script not loaded yet)
    }
  }

  list(): Promise<TelemetryEvent[]> {
    return this.inner.list();
  }

  clear(): Promise<void> {
    return this.inner.clear();
  }
}
