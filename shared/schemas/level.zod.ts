import { z } from "zod";
import {
  LevelProgramSchema,
  NumberCrystalSchema,
  PaletteTokenSchema,
  PrimitiveCommandSchema,
  ProgramBlockSchema,
} from "./program.zod";
import { LocalizedTextSchema, RuneGlyphSchema, WorldIdSchema } from "./world.zod";

export {
  ConditionExprSchema,
  CrystalSlotSchema,
  LevelProgramSchema,
  NumCompareOpSchema,
  NumberCrystalSchema,
  NumberExprSchema,
  PaletteTokenSchema,
  PrimitiveCommandSchema,
  ProgramBlockSchema,
  SayExprSchema,
  WordCompareOpSchema,
  WordCrystalSchema,
  WordExprSchema,
} from "./program.zod";
export type {
  BlockType,
  ConditionExpr,
  CrystalSlot,
  LevelProgram,
  MemoryState,
  NumCompareOp,
  NumberCrystal,
  NumberExpr,
  PaletteToken,
  PrimitiveCommand,
  ProgramBlock,
  SayExpr,
  WordCompareOp,
  WordCrystal,
  WordExpr,
} from "./program.zod";
export type { LocalizedText } from "./world.zod";

export const DirectionSchema = z.enum(["N", "E", "S", "W"]);
export const CommandSchema = z.union([PrimitiveCommandSchema, z.literal("P1")]);

export const FloorSchema = z.union([z.literal(0), z.literal(1)]);

export const TopologyArchetypeSchema = z.enum([
  "lanes",
  "multi-floor",
  "islands",
  "open-field",
  "hybrid",
]);

export const TopologySchema = z.object({
  archetype: TopologyArchetypeSchema,
  lanes: z.number().int().min(1).max(5).optional(),
  floors: z.union([z.literal(1), z.literal(2)]).default(1),
  gridWidth: z.number().int().min(1).max(40),
  gridHeight: z.number().int().min(1).max(40),
});

export const TileTypeSchema = z.enum([
  "ground",
  "void",
  "switch",
  "door",
  "teleport",
  "cracked",
  "shard",
  "threshold_gate",
  "echo_monolith",
  "whisper_gate",
  "exit",
]);

export const WhisperTargetSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("literal"), value: z.union([z.string(), z.number().int()]) }),
  z.object({ kind: z.literal("input"), index: z.number().int().min(0) }),
  z.object({ kind: z.literal("shards_total") }),
  z.object({ kind: z.literal("oracle_expected") }),
]);

export const ProbeKindSchema = z.enum(["numeric_hi_lo", "threshold_test", "word_hint"]);

export const BlackBoxModeSchema = z.enum(["reverse_replay", "veiled_sanctum", "echo_probe"]);

export const VeiledFeatureSchema = z.enum([
  "switch_links",
  "tile_values",
  "thresholds",
  "sensor_runes",
]);

export const BlackBoxConfigSchema = z.object({
  mode: BlackBoxModeSchema,
  /** When true, hides written objective text until DDA safety threshold is reached */
  hideDescription: z.boolean().default(false),
  /** Semantic board elements veiled until observed via free Probe runs */
  veiledFeatures: z.array(VeiledFeatureSchema).default([]),
  /** Oracle case IDs shown as free Ghost Replays / Probe targets (remaining cases stay hidden) */
  visibleEchoIds: z.array(z.string().min(1)).default([]),
  /** Allows toggling static end-state preview on visible Echoes */
  showTargetPreview: z.boolean().default(true),
});

export const TileThresholdSchema = z.object({
  slot: NumberCrystalSchema.default("A"),
  minVar: z.number().int().min(1),
  minShards: z.number().int().min(0).default(0),
  matchShards: z.boolean().default(false),
});

export const TileSchema = z
  .object({
    x: z.number().int().min(0),
    y: z.number().int().min(0),
    floor: FloorSchema.default(0),
    type: TileTypeSchema,
    /** Floor 0 uses height 0..1; Floor 1 uses height 2..3 */
    height: z.number().int().min(0).max(3).default(0),
    sensorRune: RuneGlyphSchema.optional(),
    linkRune: RuneGlyphSchema.optional(),
    /** Numeric value read by VAR_READ -> [A]/[B] */
    tileValue: z.number().int().min(-999).max(999).optional(),
    /** Word value read by VAR_READ -> [E] (updated dynamically in probeMode) */
    sensorWord: z.string().max(32).optional(),
    /** For threshold_gate: enforces var & shard integrity */
    threshold: TileThresholdSchema.optional(),
    /** Target value for whisper_gate (supports reach_exit/hybrid shortcut gates) */
    whisperTarget: WhisperTargetSchema.optional(),
    /** When true, a wrong SAY at the gate immediately fails with WRONG_SPEECH */
    strictGate: z.boolean().default(true),
    /** When true (M2 Binary Vault / Echo Probe), SAY updates sensorWord without failing */
    probeMode: z.boolean().default(false),
    /** Optional probe response strategy; defaults to "numeric_hi_lo" for M2 compatibility */
    probeKind: ProbeKindSchema.optional(),
    /** Renders translucent cutaway arch when floor=1 sits above a walkable floor=0 tile */
    cutaway: z.boolean().optional(),
    /** Non-walkable architectural ruin block placed solely for world silhouette & visual depth */
    decorative: z.boolean().optional(),
    id: z.string().optional(),
    targetId: z.string().optional(),
    state: z.boolean().optional(),
  })
  .superRefine((tile, ctx) => {
    if (tile.floor === 0 && tile.height > 1) {
      ctx.addIssue({
        code: "custom",
        path: ["height"],
        message: "Floor 0 tiles must have height 0 or 1",
      });
    }
    if (tile.floor === 1 && tile.height < 2) {
      ctx.addIssue({
        code: "custom",
        path: ["height"],
        message: "Floor 1 tiles must have height 2 or 3",
      });
    }
  });

export const PositionSchema = z.object({
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  floor: FloorSchema.default(0),
});

export const RobotSchema = z.object({
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  floor: FloorSchema.default(0),
  dir: DirectionSchema,
});

export const GameStatusSchema = z.enum(["IDLE", "RUNNING", "WAITING_FOR_INPUT", "WIN", "FAIL"]);

export const GoalLampSchema = z.object({
  id: z.string().min(1),
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  floor: FloorSchema.default(0),
  initialLit: z.boolean().default(false),
  targetLit: z.boolean().default(true),
  optional: z.boolean().default(false),
});

export const LightModeSchema = z.enum(["ignite_only", "toggle"]);

export const GroundTruthCountSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("input"), index: z.number().int().min(0) }),
  z.object({ kind: z.literal("shards_total") }),
  z.object({ kind: z.literal("oracle_expected") }),
]);

export const PrimaryWinConditionSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("all_lit") }),
  z.object({ mode: z.literal("at_least"), minLit: z.number().int().min(1) }),
  z.object({ mode: z.literal("exact_state") }),
  z.object({
    mode: z.literal("dynamic_count"),
    truth: GroundTruthCountSchema,
    alsoReachExit: z.boolean().default(false),
  }),
  z.object({ mode: z.literal("reach_exit") }),
  z.object({
    mode: z.literal("whisper_speech"),
    target: WhisperTargetSchema,
    gateId: z.string().optional(),
    alsoExactState: z.boolean().default(false),
  }),
]);

export const WinConditionSchema = z.discriminatedUnion("mode", [
  ...PrimaryWinConditionSchema.options,
  z.object({
    mode: z.literal("hybrid"),
    primary: PrimaryWinConditionSchema,
  }),
]);

export const InputSpecSchema = z
  .discriminatedUnion("kind", [
    z.object({
      kind: z.literal("integer"),
      min: z.number().int().min(-99).max(99),
      max: z.number().int().min(-99).max(99),
      chips: z.array(z.number().int()).optional(),
      prompt: LocalizedTextSchema,
    }),
    z.object({
      kind: z.literal("choice"),
      options: z
        .array(
          z.object({
            value: z.string().min(1).max(32),
            label: LocalizedTextSchema,
            aliases: z.array(z.string()).optional(),
          }),
        )
        .min(1),
      allowFreeText: z.boolean().default(false),
      prompt: LocalizedTextSchema,
    }),
  ])
  .superRefine((spec, ctx) => {
    if (spec.kind === "integer") {
      if (spec.min > spec.max) {
        ctx.addIssue({ code: "custom", message: "InputSpec min must be <= max" });
      }
      if (spec.chips?.some((c) => c < spec.min || c > spec.max)) {
        ctx.addIssue({ code: "custom", message: "InputSpec chip outside [min, max]" });
      }
    }
  });

export const TileOverrideSchema = z.object({
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  floor: FloorSchema.default(0),
  type: TileTypeSchema.optional(),
  height: z.number().int().min(0).max(3).optional(),
  sensorRune: RuneGlyphSchema.nullable().optional(),
  tileValue: z.number().int().min(-999).max(999).nullable().optional(),
  sensorWord: z.string().max(32).nullable().optional(),
  threshold: TileThresholdSchema.nullable().optional(),
  whisperTarget: WhisperTargetSchema.nullable().optional(),
  state: z.boolean().optional(),
});

export const OracleCaseSchema = z.object({
  id: z.string().min(1),
  label: LocalizedTextSchema,
  inputTape: z.array(z.union([z.number().int(), z.string()])).optional(),
  tileOverrides: z.array(TileOverrideSchema).optional(),
  goalOverrides: z.array(GoalLampSchema).optional(),
  expectedLitCount: z.number().int().min(0).optional(),
  expectedSpeech: z.union([z.string(), z.number().int()]).optional(),
  n: z.number().int().min(1).optional(),
});

export const RunicSealKindSchema = z.enum(["swift", "compact", "architect"]);
export const BigOSealSchema = z.enum(["O(1)", "O(log n)", "O(n)", "O(n^2)"]);

export const SealRuleSchema = z.object({
  kind: RunicSealKindSchema,
  maxCommands: z.number().int().min(1).optional(),
  maxSteps: z.number().int().min(1).optional(),
  requireAllOptionalLamps: z.boolean().optional(),
  bigOBadge: BigOSealSchema.optional(),
  maxStepsByOracleCase: z.record(z.string(), z.number().int().min(1)).optional(),
  tooltip: LocalizedTextSchema,
});

export const SampleSolutionSchema = z.object({
  tier: z.enum(["clear", "swift", "compact", "architect"]),
  program: LevelProgramSchema,
  inputTape: z.array(z.union([z.number().int(), z.string()])).optional(),
  expectedBigO: BigOSealSchema.optional(),
});

export const LevelSchema = z.object({
  schemaVersion: z.literal(2).default(2),
  id: z.number().int().min(1),
  code: z.string().min(1),
  title: LocalizedTextSchema,
  description: LocalizedTextSchema,
  worldId: WorldIdSchema,
  topology: TopologySchema,
  layout: z.array(TileSchema),
  start: RobotSchema,
  goals: z.array(GoalLampSchema),
  lightMode: LightModeSchema.default("ignite_only"),
  winCondition: WinConditionSchema,
  availableBlocks: z.array(PaletteTokenSchema),
  maxCommands: z.number().int().min(1),
  parCommands: z.number().int().min(1).optional(),
  parSteps: z.number().int().min(1).optional(),
  parTimeSec: z.number().int().min(1).optional(),
  bonusStepAllowance: z.number().int().min(0).optional(),
  starterProgram: z.array(ProgramBlockSchema).optional(),
  starterProc1: z.array(ProgramBlockSchema).optional(),
  inputSpecs: z.array(InputSpecSchema).optional(),
  oracleCases: z.array(OracleCaseSchema).optional(),
  sealRules: z.array(SealRuleSchema).default([]),
  sampleSolutions: z.array(SampleSolutionSchema).default([]),
  antiHardcodeProgram: LevelProgramSchema.optional(),
  hints: z.array(LocalizedTextSchema).optional(),
  /** Optional Reverse / Black-Box mode configuration (used by Daily Ruin Trial & admin builder) */
  blackBox: BlackBoxConfigSchema.optional(),
});

export const LevelsSchema = z.array(LevelSchema);

export type Direction = z.infer<typeof DirectionSchema>;
export type Command = z.infer<typeof CommandSchema>;
export type Floor = z.infer<typeof FloorSchema>;
export type TopologyArchetype = z.infer<typeof TopologyArchetypeSchema>;
export type Topology = z.infer<typeof TopologySchema>;
export type TileType = z.infer<typeof TileTypeSchema>;
export type WhisperTarget = z.infer<typeof WhisperTargetSchema>;
export type ProbeKind = z.infer<typeof ProbeKindSchema>;
export type BlackBoxMode = z.infer<typeof BlackBoxModeSchema>;
export type VeiledFeature = z.infer<typeof VeiledFeatureSchema>;
export type BlackBoxConfig = z.infer<typeof BlackBoxConfigSchema>;
export type TileThreshold = z.infer<typeof TileThresholdSchema>;
export type Tile = z.infer<typeof TileSchema>;
export type Position = z.infer<typeof PositionSchema>;
export type Robot = z.infer<typeof RobotSchema>;
export type GameStatus = z.infer<typeof GameStatusSchema>;
export type GoalLamp = z.infer<typeof GoalLampSchema>;
export type LightMode = z.infer<typeof LightModeSchema>;
export type GroundTruthCount = z.infer<typeof GroundTruthCountSchema>;
export type PrimaryWinCondition = z.infer<typeof PrimaryWinConditionSchema>;
export type WinCondition = z.infer<typeof WinConditionSchema>;
export type InputSpec = z.infer<typeof InputSpecSchema>;
export type TileOverride = z.infer<typeof TileOverrideSchema>;
export type OracleCase = z.infer<typeof OracleCaseSchema>;
export type RunicSealKind = z.infer<typeof RunicSealKindSchema>;
export type BigOSeal = z.infer<typeof BigOSealSchema>;
export type SealRule = z.infer<typeof SealRuleSchema>;
export type SampleSolution = z.infer<typeof SampleSolutionSchema>;
export type Level = z.infer<typeof LevelSchema>;
export type LevelData = Level;
