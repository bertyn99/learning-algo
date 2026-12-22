import type { TelemetryEvent } from "#shared/schemas/telemetry.zod";
import { describe, expect, it, vi } from "vitest";
import { createDefaultProgressSave } from "#shared/schemas/progress.zod";
import {
  toUmamiPayload,
  UmamiTelemetryRepository,
} from "../../../modules/game-storage/runtime/app/adapters/umami.adapter";
import { projectStreakColumns } from "../../../server/utils/cloudProgressDb";

const completeEvent: TelemetryEvent = {
  type: "level_complete",
  levelId: 7,
  worldId: "ember-forge",
  timestamp: "2026-01-01T00:00:00.000Z",
  attempt: 3,
  stars: 2,
  score: 1100,
  commandsUsed: 5,
  sealsEarned: 1,
};

function makeInner() {
  return {
    record: vi.fn(async () => {}),
    list: vi.fn(async () => []),
    clear: vi.fn(async () => {}),
  };
}

describe("umami telemetry adapter", () => {
  it("maps events to flat PII-free payloads without client timestamps", () => {
    expect(toUmamiPayload(completeEvent)).toEqual({
      name: "level_complete",
      data: {
        level_id: 7,
        attempt: 3,
        world_id: "ember-forge",
        stars: 2,
        score: 1100,
        commands_used: 5,
        seals_earned: 1,
      },
    });
  });

  it("maps oracle_result events", () => {
    const payload = toUmamiPayload({
      type: "oracle_result",
      levelId: 24,
      timestamp: "2026-01-01T00:00:00.000Z",
      attempt: 1,
      passed: true,
      casesTotal: 3,
      earnedBigO: "O(n)",
    });
    expect(payload.name).toBe("oracle_result");
    expect(payload.data).toEqual({
      level_id: 24,
      attempt: 1,
      passed: true,
      cases_total: 3,
      earned_big_o: "O(n)",
    });
  });

  it("persists to the inner repo and mirrors to Umami", async () => {
    const inner = makeInner();
    const track = vi.fn();
    const repo = new UmamiTelemetryRepository(inner, track);

    await repo.record(completeEvent);

    expect(inner.record).toHaveBeenCalledWith(completeEvent);
    expect(track).toHaveBeenCalledWith("level_complete", expect.objectContaining({ level_id: 7 }));
  });

  it("never throws when Umami tracking fails", async () => {
    const inner = makeInner();
    const repo = new UmamiTelemetryRepository(inner, () => {
      throw new Error("blocked by ad-blocker");
    });

    await expect(repo.record(completeEvent)).resolves.toBeUndefined();
    expect(inner.record).toHaveBeenCalledOnce();
  });
});

describe("streak column projection", () => {
  it("projects streak habit columns and keeps longest_streak monotonic", () => {
    const save = createDefaultProgressSave();
    save.streak = { count: 2, freezes: 1, lastPlayedDate: "2026-01-05" };

    expect(projectStreakColumns(save, 9)).toEqual({
      current_streak: 2,
      longest_streak: 9,
      streak_freezes: 1,
      last_active_date: "2026-01-05",
    });
    expect(projectStreakColumns(save, 0).longest_streak).toBe(2);
  });

  it("returns null last_active_date for players who never played", () => {
    expect(projectStreakColumns(createDefaultProgressSave()).last_active_date).toBeNull();
  });
});
