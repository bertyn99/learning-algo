import { z } from "zod";
import { BigOSealSchema } from "./level.zod";
import { WorldIdSchema } from "./world.zod";

export const NarrativeMoodSchema = z.enum([
  "calm",
  "curious",
  "excited",
  "proud",
  "playful",
  "worried",
]);

export const BarkSurfaceSchema = z.enum(["hub", "play_idle", "play_fail", "play_win"]);

export const NarrativeChoiceValueSchema = z.object({
  value: z.string().min(1).max(64),
  updatedAt: z.string(),
});

export const NarrativeProgressSchema = z.object({
  seenScenes: z.array(z.string().min(1)).max(64).default([]),
  seenBarks: z.array(z.string().min(1)).max(128).default([]),
  codexRead: z.array(z.string().min(1)).max(64).default([]),
  choices: z.record(z.string(), NarrativeChoiceValueSchema).default({}),
});

export const NarrativeChoiceEffectSchema = z.object({
  key: z.string().min(1).max(64),
  value: z.string().min(1).max(64),
});

export type NarrativeMood = z.infer<typeof NarrativeMoodSchema>;
export type BarkSurface = z.infer<typeof BarkSurfaceSchema>;
export type NarrativeChoiceValue = z.infer<typeof NarrativeChoiceValueSchema>;
export type NarrativeProgress = z.infer<typeof NarrativeProgressSchema>;
export type NarrativeChoiceEffect = z.infer<typeof NarrativeChoiceEffectSchema>;

export const MAX_NARRATIVE_SEEN_SCENES = 64;
export const MAX_NARRATIVE_SEEN_BARKS = 128;
export const MAX_NARRATIVE_CODEX_READ = 64;

export type NarrativeConceptKey =
  | "movement_jump"
  | "switch_door"
  | "fixed_loop"
  | "if_rune"
  | "memory_vars"
  | "while_loop"
  | "voice_io"
  | "proc_params"
  | "binary_probe";

export type NarrativeCondition =
  | { kind: "always" }
  | { kind: "world_completed"; worldId: z.infer<typeof WorldIdSchema>; minCount?: number }
  | { kind: "level_cleared"; levelId: number; minStars?: 1 | 2 | 3 }
  | { kind: "big_o_earned"; levelId?: number; seal?: z.infer<typeof BigOSealSchema> }
  | { kind: "concept_mastered"; conceptId: NarrativeConceptKey; minBox?: number }
  | { kind: "streak_at_least"; count: number }
  | { kind: "cosmetic_equipped"; slot: "scarf" | "eyes" | "crown" }
  | { kind: "choice_equals"; key: string; value: string }
  | { kind: "consecutive_fails_at_least"; count: number }
  | { kind: "has_seen_scene"; sceneId: string }
  | { kind: "has_fail_reason"; reasons: string[] }
  | { kind: "all"; conditions: NarrativeCondition[] }
  | { kind: "any"; conditions: NarrativeCondition[] }
  | { kind: "not"; condition: NarrativeCondition };

export interface NarrativeText {
  fr: string;
  en: string;
}

export type LocalizedText = NarrativeText;

export interface DialogueChoice {
  id: string;
  label: LocalizedText;
  next: string;
  condition?: NarrativeCondition;
  setChoice?: NarrativeChoiceEffect;
}

export interface DialogueNode {
  id: string;
  mood: NarrativeMood;
  text: LocalizedText;
  choices?: DialogueChoice[];
  next?: string;
  end?: boolean;
}

export interface DialogueScene {
  id: string;
  worldId?: z.infer<typeof WorldIdSchema>;
  levelId?: number;
  kind: "prologue" | "epilogue";
  title: LocalizedText;
  trigger: NarrativeCondition;
  startNodeId: string;
  nodes: Record<string, DialogueNode>;
}

export interface BarkRule {
  id: string;
  surface: BarkSurface;
  priority: number;
  once?: boolean;
  cooldownRuns?: number;
  mood: NarrativeMood;
  text: LocalizedText;
  when: NarrativeCondition;
}

export interface CodexEntry {
  id: string;
  category: "concept" | "sanctum";
  conceptId?: NarrativeConceptKey;
  worldId?: z.infer<typeof WorldIdSchema>;
  title: LocalizedText;
  vignette: LocalizedText;
  summary: LocalizedText;
  unlockWhen: NarrativeCondition;
  architectTitle: LocalizedText;
  architectNote: LocalizedText;
  architectWhen: NarrativeCondition;
}

export function createDefaultNarrativeProgress(): NarrativeProgress {
  return {
    seenScenes: [],
    seenBarks: [],
    codexRead: [],
    choices: {},
  };
}
