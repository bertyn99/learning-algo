import type { RuneGlyph } from "./world.zod";
import { z } from "zod";
import { LegacyWorldIdSchema, RuneGlyphSchema } from "./world.zod";

export const LocalizedTextSchema = z.union([
  z.string(),
  z.object({
    fr: z.string(),
    en: z.string(),
  }),
]);

export const DirectionSchema = z.enum(["N", "E", "S", "W"]);

export const CommandSchema = z.enum(["MOVE", "TURN_L", "TURN_R", "JUMP", "LIGHT", "P1"]);

export const BlockTypeSchema = z.preprocess(
  (val) => (val === "IF_COLOR" ? "IF_RUNE" : val),
  z.enum(["COMMAND", "LOOP", "IF_RUNE"]),
);

export const LEGACY_COLOR_TO_RUNE: Record<string, RuneGlyph> = {
  red: "circle",
  blue: "triangle",
  green: "diamond",
  yellow: "hexagon",
};

export type LocalizedText = z.infer<typeof LocalizedTextSchema>;
export type Direction = z.infer<typeof DirectionSchema>;
export type Command = z.infer<typeof CommandSchema>;
export type BlockType = "COMMAND" | "LOOP" | "IF_RUNE";

export interface ProgramBlock {
  id: string;
  type: BlockType;
  command?: Command;
  children?: ProgramBlock[];
  iterations?: number;
  conditionRune?: RuneGlyph;
  conditionColor?: string;
}

export const ProgramBlockSchema: z.ZodType<ProgramBlock> = z
  .object({
    id: z.string(),
    type: BlockTypeSchema,
    command: CommandSchema.optional(),
    get children(): z.ZodOptional<z.ZodArray<z.ZodType<ProgramBlock>>> {
      return z.array(ProgramBlockSchema).optional();
    },
    iterations: z.number().int().min(1).max(20).optional(),
    conditionRune: RuneGlyphSchema.optional(),
    conditionColor: z.string().optional(),
  })
  .transform((block): ProgramBlock => {
    if (!block.conditionRune && block.conditionColor) {
      const mapped = LEGACY_COLOR_TO_RUNE[block.conditionColor];
      if (mapped) {
        return {
          ...block,
          conditionRune: mapped,
        };
      }
    }
    return block;
  });

export const TileTypeSchema = z.enum(["ground", "void", "switch", "door", "teleport", "cracked"]);

export const TileSchema = z.object({
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  type: TileTypeSchema,
  height: z.number().int().min(0),
  sensorRune: RuneGlyphSchema.optional(),
  linkRune: RuneGlyphSchema.optional(),
  color: z.string().optional(),
  id: z.string().optional(),
  targetId: z.string().optional(),
  state: z.boolean().optional(),
});

export const PositionSchema = z.object({
  x: z.number().min(0),
  y: z.number().min(0),
});

export const RobotSchema = z.object({
  x: z.number().min(0),
  y: z.number().min(0),
  dir: DirectionSchema,
});

export const GameStatusSchema = z.enum(["IDLE", "RUNNING", "WIN", "FAIL"]);

export const BigOSealSchema = z.enum(["O(1)", "O(log n)", "O(n)", "O(n^2)"]);

export const SealRuleSchema = z.object({
  targetSeal: BigOSealSchema,
  maxCommands: z.number().min(1).optional(),
  maxSteps: z.number().min(1).optional(),
  requireBlock: z.union([CommandSchema, BlockTypeSchema]).optional(),
  tooltip: LocalizedTextSchema,
});

export const LevelProgramSchema = z.object({
  main: z.array(ProgramBlockSchema),
  proc1: z.array(ProgramBlockSchema).optional(),
});

export const AvailableBlockSchema = z.union([CommandSchema, BlockTypeSchema]);

export const LevelSchema = z.object({
  id: z.number(),
  title: LocalizedTextSchema,
  description: LocalizedTextSchema,
  worldId: LegacyWorldIdSchema.optional(),
  gridSize: z.number().min(1),
  layout: z.array(TileSchema),
  start: z.object({
    x: z.number().min(0),
    y: z.number().min(0),
    dir: DirectionSchema,
  }),
  goals: z.array(PositionSchema),
  availableBlocks: z.array(AvailableBlockSchema),
  maxCommands: z.number().min(1),
  parCommands: z.number().min(1).optional(),
  parSteps: z.number().min(1).optional(),
  parTimeSec: z.number().min(1).optional(),
  starterProgram: z.array(ProgramBlockSchema).optional(),
  starterProc1: z.array(ProgramBlockSchema).optional(),
  sampleSolution: LevelProgramSchema.optional(),
  sealRule: SealRuleSchema.optional(),
  hints: z.array(LocalizedTextSchema).optional(),
});

export const LevelsSchema = z.array(LevelSchema);

export type TileType = z.infer<typeof TileTypeSchema>;
export type Tile = z.infer<typeof TileSchema>;
export type Position = z.infer<typeof PositionSchema>;
export type Robot = z.infer<typeof RobotSchema>;
export type GameStatus = z.infer<typeof GameStatusSchema>;
export type BigOSeal = z.infer<typeof BigOSealSchema>;
export type SealRule = z.infer<typeof SealRuleSchema>;
export type LevelProgram = z.infer<typeof LevelProgramSchema>;
export type AvailableBlock = z.infer<typeof AvailableBlockSchema>;
export type Level = z.infer<typeof LevelSchema>;
export type LevelData = Level;
