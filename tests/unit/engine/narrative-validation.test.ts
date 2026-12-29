import type { NarrativeProgress } from "#shared/schemas/narrative.zod";
import { describe, expect, it } from "vitest";
import { BARK_RULES } from "#shared/data/narrative/barks";
import { CODEX_ENTRIES } from "#shared/data/narrative/codex";
import {
  DIALOGUE_SCENES,
  getEpilogueForLevel,
  getPrologueForLevel,
} from "#shared/data/narrative/scenes";
import { selectBark, validateBarkRules } from "#shared/engine/barks";
import {
  advanceDialogue,
  deriveNarrativeFacts,
  evaluateCondition,
  validateDialogueScene,
} from "#shared/engine/dialogue";
import {
  hasProgressDiverged,
  mergeNarrative,
  mergeProgressSaves,
} from "#shared/engine/progressMerge";
import { createDefaultProgressSave } from "#shared/schemas/progress.zod";

describe("narrative data integrity", () => {
  it("validates all 13 dialogue scenes with zero errors", () => {
    expect(DIALOGUE_SCENES).toHaveLength(13);
    for (const scene of DIALOGUE_SCENES) {
      expect(validateDialogueScene(scene), `Scene ${scene.id}`).toEqual([]);
    }
    // W2–W7 prologues and W1–W7 boss epilogues
    for (const levelId of [7, 13, 19, 25, 31, 37]) {
      expect(getPrologueForLevel(levelId)).toBeDefined();
    }
    for (const levelId of [6, 12, 18, 24, 30, 36, 40]) {
      expect(getEpilogueForLevel(levelId)).toBeDefined();
    }
  });

  it("validates all bark rules with unique IDs and length budgets", () => {
    expect(BARK_RULES.length).toBeGreaterThanOrEqual(10);
    expect(validateBarkRules(BARK_RULES)).toEqual([]);
  });

  it("validates all 16 Field Journal codex entries (9 concepts + 7 sanctums)", () => {
    expect(CODEX_ENTRIES).toHaveLength(16);
    expect(CODEX_ENTRIES.filter((e) => e.category === "concept")).toHaveLength(9);
    expect(CODEX_ENTRIES.filter((e) => e.category === "sanctum")).toHaveLength(7);

    const ids = new Set<string>();
    for (const entry of CODEX_ENTRIES) {
      expect(ids.has(entry.id)).toBe(false);
      ids.add(entry.id);
      for (const lang of ["fr", "en"] as const) {
        expect(entry.title[lang].trim().length).toBeGreaterThan(0);
        expect(entry.vignette[lang].trim().length).toBeGreaterThan(0);
        expect(entry.summary[lang].trim().length).toBeGreaterThan(0);
        expect(entry.architectTitle[lang].trim().length).toBeGreaterThan(0);
        expect(entry.architectNote[lang].trim().length).toBeGreaterThan(0);
      }
    }
  });
});

describe("dialogue runner and conditions", () => {
  it("evaluates declarative conditions without eval", () => {
    const save = createDefaultProgressSave();
    save.levels["6"] = {
      stars: 3,
      bestScore: 1200,
      bestCommands: 5,
      bestSteps: 8,
      bestTimeSec: 12,
      runicSeals: ["compact"],
      sealEarned: "O(log n)",
      updatedAt: "2026-12-29T00:00:00.000Z",
    };
    save.streak.count = 5;
    save.equippedCosmetics.scarf = "scarf-seafoam";

    const facts = deriveNarrativeFacts(save, { consecutiveFails: 3, failReason: "STEP_LIMIT" });
    expect(evaluateCondition({ kind: "level_cleared", levelId: 6, minStars: 3 }, facts)).toBe(true);
    expect(evaluateCondition({ kind: "big_o_earned", seal: "O(log n)" }, facts)).toBe(true);
    expect(evaluateCondition({ kind: "streak_at_least", count: 5 }, facts)).toBe(true);
    expect(evaluateCondition({ kind: "cosmetic_equipped", slot: "scarf" }, facts)).toBe(true);
    expect(evaluateCondition({ kind: "consecutive_fails_at_least", count: 3 }, facts)).toBe(true);
    expect(evaluateCondition({ kind: "has_fail_reason", reasons: ["STEP_LIMIT"] }, facts)).toBe(
      true,
    );
    expect(
      evaluateCondition(
        { kind: "not", condition: { kind: "cosmetic_equipped", slot: "crown" } },
        facts,
      ),
    ).toBe(true);
  });

  it("applies choice effects on transition only", () => {
    const scene = getPrologueForLevel(7)!;
    const facts = deriveNarrativeFacts(createDefaultProgressSave());
    const step1 = advanceDialogue(scene, scene.startNodeId, facts, "rhythm");
    expect(step1.ended).toBe(false);
    expect(step1.nextNodeId).toBe("reply_rhythm");
    expect(step1.effect).toEqual({ key: "w2_stance", value: "rhythm" });

    const step2 = advanceDialogue(scene, "reply_rhythm", facts);
    expect(step2.ended).toBe(true);
    expect(step2.nextNodeId).toBeNull();
    expect(step2.effect).toBeUndefined();
  });
});

describe("bark selector", () => {
  it("picks highest-priority eligible bark and respects once and cooldownRuns", () => {
    const save = createDefaultProgressSave();
    save.equippedCosmetics.crown = "crown-eternal";
    save.streak.count = 7;
    const facts = deriveNarrativeFacts(save);

    const first = selectBark(BARK_RULES, {
      surface: "hub",
      facts,
      seenBarks: new Set(),
      runCount: 1,
      lastShownRunById: {},
    });
    expect(first?.id).toBe("hub_crown_equipped");

    const afterOnce = selectBark(BARK_RULES, {
      surface: "hub",
      facts,
      seenBarks: new Set(["hub_crown_equipped"]),
      runCount: 2,
      lastShownRunById: {},
    });
    expect(afterOnce?.id).toBe("hub_streak_7");

    const onCooldown = selectBark(BARK_RULES, {
      surface: "hub",
      facts,
      seenBarks: new Set(["hub_crown_equipped"]),
      runCount: 3,
      lastShownRunById: { hub_streak_7: 2 },
    });
    expect(onCooldown?.id).not.toBe("hub_streak_7");
  });
});

describe("mergeNarrative CRDT", () => {
  it("is commutative, idempotent, and detected by hasProgressDiverged", () => {
    const a: NarrativeProgress = {
      seenScenes: ["prologue_w2_ember_forge"],
      seenBarks: ["hub_streak_3"],
      codexRead: ["sanctum_abyssal"],
      choices: {
        w2_stance: { value: "rhythm", updatedAt: "2026-12-28T10:00:00.000Z" },
      },
    };
    const b: NarrativeProgress = {
      seenScenes: ["epilogue_w1_boss"],
      seenBarks: ["hub_crown_equipped"],
      codexRead: ["concept_fixed_loop"],
      choices: {
        w2_stance: { value: "caution", updatedAt: "2026-12-29T10:00:00.000Z" },
        w3_stance: { value: "observer", updatedAt: "2026-12-29T10:00:00.000Z" },
      },
    };

    const ab = mergeNarrative(a, b)!;
    const ba = mergeNarrative(b, a)!;
    expect(ab).toEqual(ba);
    expect(mergeNarrative(ab, ab)).toEqual(ab);
    expect(ab.choices.w2_stance?.value).toBe("caution");
    expect(ab.seenScenes).toEqual(["epilogue_w1_boss", "prologue_w2_ember_forge"]);

    const saveA = { ...createDefaultProgressSave(), narrative: a };
    const saveB = { ...createDefaultProgressSave(), narrative: b };
    const merged = mergeProgressSaves(saveA, saveB);
    expect(hasProgressDiverged(merged, saveB)).toBe(true);
    expect(hasProgressDiverged(merged, merged)).toBe(false);
  });
});
