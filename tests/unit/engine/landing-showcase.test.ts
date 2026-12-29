import { LevelSchema } from "#shared/schemas/level.zod";
import { describe, expect, it } from "vitest";
import levelsData from "../../../app/data/levels.json";
import {
  CAMPAIGN_LEVEL_COUNT,
  HERO_SHOWCASE_LEVEL,
  WORLD_ENTRY_STUBS,
} from "../../../app/data/landingShowcase";
import type { Level } from "#shared/schemas/level.zod";

const levels = levelsData as unknown as Level[];

describe("landingShowcase consistency", () => {
  it("matches campaign level count", () => {
    expect(CAMPAIGN_LEVEL_COUNT).toBe(levels.filter((l) => l.id < 90).length);
  });

  it("matches HERO_SHOWCASE_LEVEL in levels.json", () => {
    const raw = levels.find((l) => l.id === HERO_SHOWCASE_LEVEL.id);
    expect(raw).toBeDefined();
    const { hints: _hints, starterProgram: _starterProgram, ...real } = LevelSchema.parse(raw);
    const { hints: _stubHints, ...stub } = HERO_SHOWCASE_LEVEL;
    expect(stub).toEqual(real);
  });

  it("matches the first campaign level of every world in levels.json", () => {
    for (const stub of WORLD_ENTRY_STUBS) {
      const first = levels.find((l) => l.worldId === stub.worldId);
      expect(first, `Missing world ${stub.worldId}`).toBeDefined();
      expect(stub.levelId).toBe(first!.id);
      expect(stub.levelTitle).toEqual(first!.title);
    }
  });
});
