import type {
  DialogueChoice,
  DialogueNode,
  DialogueScene,
  NarrativeChoiceEffect,
  NarrativeCondition,
} from "../schemas/narrative.zod";
import type { ProgressSave } from "../schemas/progress.zod";

export interface NarrativeLiveContext {
  levelId?: number;
  worldId?: string;
  consecutiveFails?: number;
  failReason?: string;
}

export interface NarrativeFacts {
  levels: ProgressSave["levels"];
  worlds: ProgressSave["worlds"];
  streakCount: number;
  equippedCosmetics: ProgressSave["equippedCosmetics"];
  conceptMastery: ProgressSave["conceptMastery"];
  seenScenes: Set<string>;
  choices: Record<string, string>;
  live: NarrativeLiveContext;
}

/**
 * Derives a read-only narrative fact snapshot from ProgressSave plus optional live run state.
 */
export function deriveNarrativeFacts(
  save: ProgressSave,
  live: NarrativeLiveContext = {},
): NarrativeFacts {
  const choices: Record<string, string> = {};
  for (const [k, entry] of Object.entries(save.narrative?.choices ?? {})) {
    choices[k] = entry.value;
  }
  return {
    levels: save.levels,
    worlds: save.worlds,
    streakCount: save.streak.count,
    equippedCosmetics: save.equippedCosmetics ?? {},
    conceptMastery: save.conceptMastery ?? {},
    seenScenes: new Set(save.narrative?.seenScenes ?? []),
    choices,
    live,
  };
}

/**
 * Sandboxed declarative condition evaluator (zero eval / zero string expressions).
 */
export function evaluateCondition(condition: NarrativeCondition, facts: NarrativeFacts): boolean {
  switch (condition.kind) {
    case "always":
      return true;
    case "world_completed": {
      const worldProg = facts.worlds[condition.worldId];
      const count = worldProg?.completedLevels ?? 0;
      const needed = condition.minCount ?? 1;
      return count >= needed;
    }
    case "level_cleared": {
      const entry = facts.levels[String(condition.levelId)];
      if (!entry) return false;
      return condition.minStars === undefined || entry.stars >= condition.minStars;
    }
    case "big_o_earned": {
      if (condition.levelId !== undefined) {
        const entry = facts.levels[String(condition.levelId)];
        if (!entry?.sealEarned) return false;
        return condition.seal === undefined || entry.sealEarned === condition.seal;
      }
      return Object.values(facts.levels).some(
        (entry) =>
          Boolean(entry.sealEarned) &&
          (condition.seal === undefined || entry.sealEarned === condition.seal),
      );
    }
    case "concept_mastered": {
      const entry = facts.conceptMastery[condition.conceptId];
      if (!entry) return false;
      return condition.minBox === undefined || entry.box >= condition.minBox;
    }
    case "streak_at_least":
      return facts.streakCount >= condition.count;
    case "cosmetic_equipped":
      return Boolean(facts.equippedCosmetics[condition.slot]);
    case "choice_equals":
      return facts.choices[condition.key] === condition.value;
    case "consecutive_fails_at_least":
      return (facts.live.consecutiveFails ?? 0) >= condition.count;
    case "has_seen_scene":
      return facts.seenScenes.has(condition.sceneId);
    case "has_fail_reason":
      return (
        typeof facts.live.failReason === "string" &&
        condition.reasons.includes(facts.live.failReason)
      );
    case "all":
      return condition.conditions.every((sub) => evaluateCondition(sub, facts));
    case "any":
      return condition.conditions.some((sub) => evaluateCondition(sub, facts));
    case "not":
      return !evaluateCondition(condition.condition, facts);
  }
}

export function getDialogueNode(scene: DialogueScene, nodeId: string): DialogueNode | undefined {
  return scene.nodes[nodeId];
}

export function getAvailableChoices(node: DialogueNode, facts: NarrativeFacts): DialogueChoice[] {
  if (!node.choices) return [];
  return node.choices.filter(
    (choice) => !choice.condition || evaluateCondition(choice.condition, facts),
  );
}

export interface AdvanceDialogueResult {
  nextNodeId: string | null;
  ended: boolean;
  effect?: NarrativeChoiceEffect;
}

/**
 * Steps a dialogue scene by either picking a choice or advancing along `next`.
 * Effects are strictly applied on choice transitions (revisit-safe).
 */
export function advanceDialogue(
  scene: DialogueScene,
  currentNodeId: string,
  facts: NarrativeFacts,
  choiceId?: string,
): AdvanceDialogueResult {
  const node = scene.nodes[currentNodeId];
  if (!node || node.end) {
    return { nextNodeId: null, ended: true };
  }

  if (choiceId !== undefined) {
    const choice = getAvailableChoices(node, facts).find((c) => c.id === choiceId);
    if (!choice) {
      return { nextNodeId: currentNodeId, ended: false };
    }
    const target = scene.nodes[choice.next];
    if (!target || target.end) {
      return {
        nextNodeId: null,
        ended: true,
        ...(choice.setChoice ? { effect: choice.setChoice } : {}),
      };
    }
    return {
      nextNodeId: choice.next,
      ended: false,
      ...(choice.setChoice ? { effect: choice.setChoice } : {}),
    };
  }

  if (node.next) {
    const target = scene.nodes[node.next];
    if (!target || target.end) {
      return { nextNodeId: null, ended: true };
    }
    return { nextNodeId: node.next, ended: false };
  }

  return { nextNodeId: null, ended: true };
}

export const DIALOGUE_MAX_TEXT_CHARS = 220;
export const DIALOGUE_MAX_CHOICE_CHARS = 32;

/**
 * Validates a DialogueScene for missing targets, dead ends, unreachable nodes,
 * unguarded cycles, and bilingual length budgets.
 */
export function validateDialogueScene(scene: DialogueScene): string[] {
  const errors: string[] = [];
  if (!scene.nodes[scene.startNodeId]) {
    errors.push(`[${scene.id}] Missing startNodeId "${scene.startNodeId}"`);
    return errors;
  }

  const visited = new Set<string>();
  const visiting = new Set<string>();

  const walk = (nodeId: string): void => {
    if (visited.has(nodeId)) return;
    if (visiting.has(nodeId)) {
      errors.push(`[${scene.id}] Cycle detected involving node "${nodeId}"`);
      return;
    }
    const node = scene.nodes[nodeId];
    if (!node) {
      errors.push(`[${scene.id}] Broken target reference "${nodeId}"`);
      return;
    }

    visiting.add(nodeId);

    for (const lang of ["fr", "en"] as const) {
      const text = node.text[lang]?.trim() ?? "";
      if (!text) {
        errors.push(`[${scene.id}/${nodeId}] Missing ${lang} text`);
      } else if (text.length > DIALOGUE_MAX_TEXT_CHARS) {
        errors.push(
          `[${scene.id}/${nodeId}] ${lang} text exceeds ${DIALOGUE_MAX_TEXT_CHARS} chars (${text.length})`,
        );
      }
    }

    if (node.end) {
      // Terminal node is valid
    } else if (node.choices && node.choices.length > 0) {
      for (const choice of node.choices) {
        for (const lang of ["fr", "en"] as const) {
          const label = choice.label[lang]?.trim() ?? "";
          if (!label) {
            errors.push(`[${scene.id}/${nodeId}/${choice.id}] Missing ${lang} choice label`);
          } else if (label.length > DIALOGUE_MAX_CHOICE_CHARS) {
            errors.push(
              `[${scene.id}/${nodeId}/${choice.id}] ${lang} label exceeds ${DIALOGUE_MAX_CHOICE_CHARS} chars (${label.length})`,
            );
          }
        }
        walk(choice.next);
      }
    } else if (node.next) {
      walk(node.next);
    } else {
      errors.push(`[${scene.id}/${nodeId}] Dead-end node (no next, choices, or end)`);
    }

    visiting.delete(nodeId);
    visited.add(nodeId);
  };

  walk(scene.startNodeId);

  for (const nodeId of Object.keys(scene.nodes)) {
    if (!visited.has(nodeId)) {
      errors.push(`[${scene.id}] Unreachable node "${nodeId}"`);
    }
  }

  return errors;
}
