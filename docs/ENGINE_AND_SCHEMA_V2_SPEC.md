# Algorune — Engine, Block Palette & Schema v2 Technical Specification

> **Status:** Approved & Architecture-Audited v2 Technical Specification
> **Parent Blueprint:** [WORLD_AND_LEVEL_BLUEPRINT.md](./WORLD_AND_LEVEL_BLUEPRINT.md) (v2.2 — 40-Level Master Spec)
> **Toolchain Targets:** Nuxt 4.7 + Nitro v3 + ViteHub (`cloudflare`), `zod@^4.6.7` (`shared/schemas/*` is single source of truth; `app/types/game.ts` re-exports only), `tsrs@^7.1.0-rc.5` (`strict: true`, `noUncheckedIndexedAccess: true`), Vitest CI, FR/EN i18n, RGPD Art. 8 safe opt-in voice.

---

## 1. v2 Block Palette, Memory Crystals & Shape-Coded AST

### 1.1 Memory Crystals & Type Safety by Construction

- **Floor Sensor Runes** remain geometric glyphs (`○ circle`, `△ triangle`, `◇ diamond`, `⬡ hexagon`).
- **Memory Crystals** are distinct labeled faceted gem badges with **2 shape-coded types**:
  - **Number Crystals (`NumberCrystal = "A" | "B"`):** `[A]` Sapphire, `[B]` Amber — signed integers clamped to `[-999, 999]` (initial value `0`).
  - **Word Crystal (`WordCrystal = "E"`):** `[E]` Coral Echo — normalized lowercase string, max `32` chars (initial value `""`).
- **Procedure Parameter (`n`):** Inside `PROC 1(n)`, `{ kind: "param" }` resolves to the integer argument passed to `PROC_CALL` (clamped to `[-999, 999]`, defaults to `0` if called without argument or referenced outside `PROC 1`).

### 1.2 Expression & Condition AST (`shared/schemas/program.zod.ts`)

Splitting `shared/schemas/program.zod.ts` from `shared/schemas/level.zod.ts` keeps schemas modular and avoids circular bloat. All recursive getters MUST declare explicit return types to satisfy `tsrs` (`strict: true`) without TS7022 circular inference errors.

```ts
export const NumberCrystalSchema = z.enum(["A", "B"]);
export const WordCrystalSchema = z.enum(["E"]);
export const CrystalSlotSchema = z.enum(["A", "B", "E"]);

export const NumberExprSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("literal"), value: z.number().int().min(-999).max(999) }),
  z.object({ kind: z.literal("var"), slot: NumberCrystalSchema }),
  z.object({ kind: z.literal("param") }), // `n` inside PROC 1(n)
]);

export const WordExprSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("literal"), value: z.string().max(32) }),
  z.object({ kind: z.literal("var"), slot: WordCrystalSchema }),
]);

export const SayExprSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("literal_num"), value: z.number().int().min(-999).max(999) }),
  z.object({ kind: z.literal("literal_word"), value: z.string().min(1).max(32) }),
  z.object({ kind: z.literal("var"), slot: CrystalSlotSchema }),
  z.object({ kind: z.literal("param") }),
]);

export const NumCompareOpSchema = z.enum(["=", "!=", ">", "<", ">=", "<="]);
export const WordCompareOpSchema = z.enum(["=", "!="]);
```

**Recursive `ConditionExpr` (with explicit getter annotations in Zod v4):**

```ts
export type ConditionExpr =
  | { kind: "on_rune"; rune: RuneGlyph }
  | { kind: "on_exit" }
  | { kind: "on_lamp"; state: "any" | "lit" | "unlit" }
  | { kind: "front_clear" }
  | { kind: "compare_num"; left: NumberExpr; op: NumCompareOp; right: NumberExpr }
  | { kind: "compare_word"; left: WordExpr; op: WordCompareOp; right: WordExpr }
  | { kind: "not"; expr: ConditionExpr }
  | { kind: "and"; left: ConditionExpr; right: ConditionExpr }
  | { kind: "or"; left: ConditionExpr; right: ConditionExpr };

export const ConditionExprSchema: z.ZodType<ConditionExpr> = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("on_rune"), rune: RuneGlyphSchema }),
  z.object({ kind: z.literal("on_exit") }),
  z.object({ kind: z.literal("on_lamp"), state: z.enum(["any", "lit", "unlit"]).default("any") }),
  z.object({ kind: z.literal("front_clear") }),
  z.object({
    kind: z.literal("compare_num"),
    left: NumberExprSchema,
    op: NumCompareOpSchema,
    right: NumberExprSchema,
  }),
  z.object({
    kind: z.literal("compare_word"),
    left: WordExprSchema,
    op: WordCompareOpSchema,
    right: WordExprSchema,
  }),
  z.object({
    kind: z.literal("not"),
    get expr(): z.ZodType<ConditionExpr> {
      return ConditionExprSchema;
    },
  }),
  z.object({
    kind: z.literal("and"),
    get left(): z.ZodType<ConditionExpr> {
      return ConditionExprSchema;
    },
    get right(): z.ZodType<ConditionExpr> {
      return ConditionExprSchema;
    },
  }),
  z.object({
    kind: z.literal("or"),
    get left(): z.ZodType<ConditionExpr> {
      return ConditionExprSchema;
    },
    get right(): z.ZodType<ConditionExpr> {
      return ConditionExprSchema;
    },
  }),
]);
```

### 1.3 Strict Discriminated `ProgramBlock` Union (12 AST Nodes)

Replacing the legacy optional-property bag with a strict discriminated union guarantees exhaustive `switch (block.type)` checking across `vm.ts`, `ast.ts`, `history.ts`, and `codegen.ts`:

```ts
export const PrimitiveCommandSchema = z.enum(["MOVE", "TURN_L", "TURN_R", "JUMP", "LIGHT"]);

export type ProgramBlock =
  | { id: string; type: "COMMAND"; command: PrimitiveCommand }
  | { id: string; type: "PROC_CALL"; proc: "P1"; arg?: NumberExpr }
  | { id: string; type: "LOOP"; count: NumberExpr; children: ProgramBlock[] }
  | { id: string; type: "WHILE"; condition: ConditionExpr; children: ProgramBlock[] }
  | {
      id: string;
      type: "IF_ELSE";
      condition: ConditionExpr;
      children: ProgramBlock[];
      elseChildren?: ProgramBlock[];
    }
  | { id: string; type: "VAR_SET"; target: NumberCrystal; value: NumberExpr }
  | {
      id: string;
      type: "VAR_CHANGE";
      target: NumberCrystal;
      op: "add" | "sub";
      delta: NumberExpr;
    }
  | { id: string; type: "VAR_READ"; target: CrystalSlot }
  | { id: string; type: "VAR_DIV2"; target: NumberCrystal }
  | { id: string; type: "INPUT_ASK"; target: CrystalSlot }
  | { id: string; type: "INPUT_LISTEN"; target: CrystalSlot }
  | { id: string; type: "OUTPUT_SAY"; value: SayExpr };
```

> **`VAR_CHANGE.op` (`"add" | "sub"`):** Supports `[A] = [A] + [B]` and `[A] = [A] - [B]` directly, solving both **Level 35 (6.5 Sovereign Trial)** computed sums/differences and **Level 38 (M2 Binary Vault)** midpoint stepping cleanly.

### 1.4 Palette Tokens (`PaletteToken`) vs. AST Node Types

`level.availableBlocks` controls which kid-friendly pills appear in each level while sharing the 12 clean AST nodes:

| Palette Token                               | Instantiates AST Node / Unlocks Capability                                                       | Unlocked In     |
| :------------------------------------------ | :----------------------------------------------------------------------------------------------- | :-------------- |
| `MOVE`, `TURN_L`, `TURN_R`, `JUMP`, `LIGHT` | `COMMAND`                                                                                        | W1 (1.1–1.2)    |
| `LOOP`                                      | `LOOP` (`count: literal 2`)                                                                      | W2 (2.1)        |
| `IF_RUNE`                                   | `IF_ELSE` (`condition: on_rune`, no `elseChildren`)                                              | W3 (3.1)        |
| `IF_ELSE`                                   | `IF_ELSE` (`condition: on_rune`, `elseChildren: []`)                                             | W3 (3.2)        |
| `VAR_READ`, `VAR_SET`, `VAR_CHANGE`         | `VAR_READ` / `VAR_SET` / `VAR_CHANGE` (`add`/`sub`)                                              | W4 (4.1–4.2)    |
| `LOOP_VAR`                                  | Enables Crystal `[A]`/`[B]` picker inside `LOOP.count`                                           | W4 (4.1)        |
| `IF_COMPARE`                                | `IF_ELSE` (`condition: compare_num`)                                                             | W4 (4.2)        |
| `WHILE`                                     | `WHILE` with pre-negated presets (`not(on_rune)`, `not(on_exit)`, `not(on_lamp)`, `front_clear`) | W4 (4.4)        |
| `INPUT_ASK`                                 | `INPUT_ASK`                                                                                      | W5 (5.1)        |
| `INPUT_LISTEN`                              | `INPUT_LISTEN`                                                                                   | W5 (5.2)        |
| `IF_WORD`                                   | `IF_ELSE` (`condition: compare_word`)                                                            | W5 (5.3)        |
| `OUTPUT_SAY`                                | `OUTPUT_SAY`                                                                                     | W5 (5.1)        |
| `PROC_1`                                    | `PROC_CALL` (no `arg`) + unlocks `P1` tab                                                        | W6 (6.1)        |
| `PROC_1_ARG`                                | `PROC_CALL` with `arg: NumberExpr` + `n` pill inside `P1`                                        | W6 (6.2)        |
| `BOOL_OPS`                                  | General `AND` / `OR` / `NOT` combinators (depth ≤ 2) in `IF_ELSE` / `WHILE`                      | W6 (6.3)        |
| `VAR_DIV2`                                  | `VAR_DIV2` (`[A] = Math.floor([A] / 2)`)                                                         | W7 (M2 / Lv 38) |

---

## 2. Zod v4 Schemas (`world.zod.ts` & `level.zod.ts`)

### 2.1 `shared/schemas/world.zod.ts` (7 Worlds)

```ts
export const WorldIdSchema = z.enum([
  "abyssal-sanctum",
  "ember-forge",
  "astral-observatory",
  "sunken-jade",
  "echo-caverns",
  "runestone-citadel",
  "masters-sanctum",
]);

export const WorldThemeSchema = z.object({
  id: WorldIdSchema,
  order: z.number().int().min(1).max(7),
  isBonusAct: z.boolean().default(false),
  name: LocalizedTextSchema,
  subtitle: LocalizedTextSchema,
  description: LocalizedTextSchema,
  backgroundImage: z.string(),
  ambientAudioKey: z.string(),
  accentColor: z.string(),
  secondaryColor: z.string(),
  gridLineColor: z.string(),
  viewportGlow: z.string(),
  tilePalette: WorldTilePaletteSchema,
});
```

### 2.2 Spatial Topology & 2-Floor Tile Model (`shared/schemas/level.zod.ts`)

Replacing single `gridSize` with explicit `gridWidth` & `gridHeight` keeps 1–5 lane corridors compact and visually tight:

```ts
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
  gridWidth: z.number().int().min(1).max(12),
  gridHeight: z.number().int().min(1).max(12),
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

export const TileSchema = z.object({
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
  /** For threshold_gate: enforces var & shard integrity (matchShards prevents SET [A]=999 forge) */
  threshold: z
    .object({
      slot: NumberCrystalSchema.default("A"),
      minVar: z.number().int().min(1),
      minShards: z.number().int().min(0).default(0),
      matchShards: z.boolean().default(false),
    })
    .optional(),
  /** Target value for whisper_gate (works on reach_exit/hybrid shortcut gates like Lv 28!) */
  whisperTarget: WhisperTargetSchema.optional(),
  /** When true (default for whisper_gate), a wrong SAY at the gate immediately fails with WRONG_SPEECH */
  strictGate: z.boolean().default(true),
  /** When true (Lv 38 M2 Binary Vault), numeric SAY updates sensorWord to "plus" | "moins" | "ok" without failing */
  probeMode: z.boolean().default(false),
  /** Renders translucent cutaway arch when floor=1 sits above a walkable floor=0 tile */
  cutaway: z.boolean().optional(),
  id: z.string().optional(),
  targetId: z.string().optional(),
  state: z.boolean().optional(),
});
```

### 2.3 Goal Lamps & Exploit-Proof Win Conditions

`GoalLamp.optional: true` is the **single source of truth** for bonus lamps in `hybrid` levels (no duplicate `bonusLampIds` array):

```ts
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
```

### 2.4 Bounded `inputSpecs`, `oracleCases`, `sealRules` & `sampleSolutions`

```ts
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
  tileValue: z.number().int().nullable().optional(),
  sensorWord: z.string().nullable().optional(),
  whisperTarget: WhisperTargetSchema.nullable().optional(),
  state: z.boolean().optional(),
});

export const OracleCaseSchema = z.object({
  id: z.string().min(1),
  label: LocalizedTextSchema,
  inputTape: z.array(z.union([z.number().int(), z.string()])).optional(),
  /** Upserts tiles by (x, y, floor); newly inserted tiles default to type: "ground", height: floor * 2 */
  tileOverrides: z.array(TileOverrideSchema).optional(),
  /** Completely replaces level.goals for this Oracle case when provided */
  goalOverrides: z.array(GoalLampSchema).optional(),
  expectedLitCount: z.number().int().min(0).optional(),
  expectedSpeech: z.union([z.string(), z.number().int()]).optional(),
  /** Problem size `n` for Oracle-scaled True Big-O evaluation */
  n: z.number().int().min(1).optional(),
});

export const RunicSealKindSchema = z.enum(["swift", "compact", "architect"]);
export const BigOSealSchema = z.enum(["O(1)", "O(log n)", "O(n)", "O(n^2)"]);

export const SealRuleSchema = z.object({
  kind: RunicSealKindSchema,
  maxCommands: z.number().int().min(1).optional(),
  maxSteps: z.number().int().min(1).optional(),
  requireAllOptionalLamps: z.boolean().optional(),
  /** Only on Oracle-scaled levels where `oracleCases` vary `n` */
  bigOBadge: BigOSealSchema.optional(),
  /** Per-Oracle-case step ceilings proving asymptotic scaling */
  maxStepsByOracleCase: z.record(z.string(), z.number().int().min(1)).optional(),
  tooltip: LocalizedTextSchema,
});

export const GameStatusSchema = z.enum(["IDLE", "RUNNING", "WAITING_FOR_INPUT", "WIN", "FAIL"]);
```

**`LevelSchema` v2 Top-Level Additions:**

- `schemaVersion: z.literal(2).default(2)`
- `code: z.string()` (`"1.1"` .. `"6.6"`, `"M1"` .. `"M4"`)
- `worldId: WorldIdSchema`
- `topology: TopologySchema`
- `start: z.object({ x, y, floor: FloorSchema.default(0), dir: DirectionSchema })`
- `goals: z.array(GoalLampSchema)`
- `lightMode: LightModeSchema.default("ignite_only")`
- `winCondition: WinConditionSchema`
- `availableBlocks: z.array(PaletteTokenSchema)`
- `bonusStepAllowance?: z.number().int().min(0)` (default `6` steps per lit optional lamp in `hybrid` scoring)
- `inputSpecs?: z.array(InputSpecSchema)`
- `oracleCases?: z.array(OracleCaseSchema)`
- `sealRules: z.array(SealRuleSchema).default([])`
- `sampleSolutions: z.array(SampleSolutionSchema).default([])`
- `antiHardcodeProgram?: LevelProgram`

---

## 3. Pure Input-Tape Replay VM Contract (`shared/engine/vm.ts`)

### 3.1 Safety Caps & Explicit `FailReason`s

```ts
export const MAX_STEPS = 250;
export const MAX_DEPTH = 64;
export const MAX_OPS = 2000;
export const MAX_WHILE_ITERATIONS = 100;
export const MAX_INPUTS = 30;

export type FailReason =
  | "EMPTY_PROGRAM"
  | "INVALID_MOVE"
  | "INVALID_JUMP"
  | "STEP_LIMIT"
  | "RECURSION_LIMIT"
  | "INFINITE_LOOP"
  | "INPUT_LIMIT"
  | "ORACLE_INPUT_EXHAUSTED"
  | "INCOMPLETE_GOALS"
  | "WRONG_LAMP_STATE"
  | "WRONG_SPEECH"
  | "EXIT_NOT_REACHED";
```

### 3.2 Immutable `SimulationState` & `initSimulationState`

```ts
export type InputValue = number | string;

export interface RobotState {
  x: number;
  y: number;
  floor: 0 | 1;
  dir: Direction;
}

export interface MemoryState {
  A: number;
  B: number;
  E: string;
}

export interface SpokenRecord {
  step: number;
  value: string;
  normalized: string;
  atPos: { x: number; y: number; floor: 0 | 1 };
  facingPos: { x: number; y: number; floor: 0 | 1 };
  matchedGateId?: string;
}

export interface SimulationState {
  robot: RobotState;
  litLampIds: string[];
  interactiveState: Record<string, boolean>;
  /** Dynamic per-tile sensorWord overrides (used by M2 Binary Vault probeMode monolith) */
  dynamicSensorWords: Record<string, string>;
  vars: MemoryState;
  shardsCollected: number;
  spokenLog: SpokenRecord[];
  inputCursor: number;
}
```

- **`initSimulationState(level)`:**
  - `litLampIds`: initialized from `level.goals.filter((g) => g.initialLit).map((g) => g.id)` (critical for Eclipse Lamps!).
  - `interactiveState`: initializes `door` (`false`), `cracked` (`true`), `shard` (`true`, key `tile.id ?? shard:${x}:${y}:${floor}`), and `whisper_gate` (`tile.state ?? false`, key `tile.id ?? whisper:${x}:${y}:${floor}`).

### 3.3 `runProgram` & Input-Tape Replay Semantics

```ts
export interface RunProgramOptions {
  isOracleMode?: boolean;
  oracleCase?: OracleCase;
}

export type SimulationResult =
  | {
      status: "WAITING_FOR_INPUT";
      prompt: PendingInputPrompt;
      /** Exact index in traceFrames of the prompt_wait frame for seamless resume */
      promptFrameIndex: number;
      steps: number;
      finalState: SimulationState;
      traceFrames: TraceFrame[];
    }
  | {
      status: "WIN";
      steps: number;
      finalState: SimulationState;
      traceFrames: TraceFrame[];
      winMetrics: WinMetrics;
    }
  | {
      status: "FAIL";
      failReason: FailReason;
      steps: number;
      finalState: SimulationState;
      traceFrames: TraceFrame[];
    };
```

**Input-Tape Replay Flow:**

1. Every `INPUT_ASK` / `INPUT_LISTEN` checks `inputCount > MAX_INPUTS` → `FAIL("INPUT_LIMIT")`.
2. Reads `inputTape[state.inputCursor]`:
   - If `undefined`:
     - In `isOracleMode` → `FAIL("ORACLE_INPUT_EXHAUSTED")`.
     - Otherwise → push `prompt_wait` frame at `promptFrameIndex = traceFrames.length - 1` and return `WAITING_FOR_INPUT`.
   - If present → normalize & clamp (`A`/`B` integer in `[-999, 999]`; `E` normalized lowercase ≤ 32 chars), write to `vars[target]`, advance `inputCursor += 1`, push `input` frame, continue.
3. **Zero-Reanimation Resume:** When `submitInput(val)` appends to `inputTape` and re-runs `runProgram`, `useExecution.ts` resumes playback from `promptFrameIndex` (never re-animating frames `0..promptFrameIndex-1`). If triggered from `stepForward`, it applies `promptFrameIndex` and stays paused.

### 3.4 2-Floor Physics, Tile Context & True `O(log n)` Probe Mode (`shared/engine/tiles.ts`)

- **`TileWalkContext`:** `{ interactiveState: Readonly<Record<string, boolean>>; vars: Readonly<MemoryState>; shardsCollected: number }`. Both `vm.ts` and `GameViewport.vue` pass this to `isTileWalkable(tile, ctx)`.
- **`getTileAt(level, x, y, floor)`:** Matches `(x, y, floor)` within `0 <= x < gridWidth`, `0 <= y < gridHeight`.
- **`MOVE`:** Targets `(newX, newY, currentFloor)`. Valid iff tile exists, `tile.type !== "void"`, `isTileWalkable(target, ctx)`, and `target.height === current.height`.
- **`front_clear` condition:** Returns `true` iff `MOVE` in `robot.dir` would succeed on `(newX, newY, currentFloor)` with `target.height === current.height` and `isTileWalkable(target, ctx)`.
- **`JUMP`:** Ignores `type === "void"` tiles. Evaluates candidate on `currentFloor` (`|dh| <= 1`, walkable) and candidate on `1 - currentFloor` (`|dh| === 1`, walkable):
  - If only one candidate is valid, jump to it (updating `robot.floor` if cross-floor).
  - If both are valid, prefer ascending (`dh === +1`) when `current.floor === 0 && current.height === 1`, else `currentFloor`.
  - `validateTwoFloorVisibility(level)` forbids placing a walkable `F0 H0` tile directly beneath a `F1 H2` stair entry to prevent ambiguity.
- **`teleport`:** Updates `robot.{ x, y, floor }` to `targetTile.{ x, y, floor }`.
- **`shard`:** Walkable; on first enter, flips `interactiveState[key] = false` and increments `shardsCollected += 1` (cannot be double-collected on re-entry).
- **`threshold_gate`:** Walkable iff `vars[slot] >= minVar && shardsCollected >= minShards && (!matchShards || vars[slot] === shardsCollected)`.
- **`whisper_gate` & `probeMode` (M2 Binary Vault True `O(log n)`):**
  - When `OUTPUT_SAY(val)` runs, check tile at `robot.{x,y,floor}` OR facing tile `(x+dx, y+dy, floor)` for `type === "whisper_gate"` or `probeMode === true`.
  - **Standard `whisper_gate`:** Resolve target from `tile.whisperTarget` (falling back to `winCondition.target` if `mode === "whisper_speech"`).
    - If `normalizeWord(val) === normalizeWord(expected)` → set `interactiveState[gateKey] = true`, record `matchedGateId`, emit `{ type: "whisper_unlock", gateId }`.
    - Else if `tile.strictGate` → immediately return `FAIL("WRONG_SPEECH")` (blocks brute-force spam!).
  - **`probeMode: true` (Level 38 / M2 — The Binary Vault):**
    - Vault hides a target integer `T ∈ [1..15]` (`2^4 - 1`) in `oracleCase.expectedSpeech`.
    - Player stands at the Probe Monolith with `[A] = 8` (guess) and `[B] = 8` (step).
    - `OUTPUT_SAY([A])`: compares `Number(val)` to `T`:
      - If `< T` → sets `dynamicSensorWords[tileKey] = "plus"`.
      - If `> T` → sets `dynamicSensorWords[tileKey] = "moins"`.
      - If `=== T` → sets `dynamicSensorWords[tileKey] = "ok"`, unlocks the gate, and records `matchedGateId`!
    - Player reads `VAR_READ -> [E]`, halves `VAR_DIV2 [B]`, and updates `IF [E] == "plus" { VAR_CHANGE [A] add [B] } ELSE { VAR_CHANGE [A] sub [B] }`.
    - **True `O(log n)`:** Finds any `T ∈ [1..15]` in **≤ 4 probes** (`O(log n)`), whereas linear scan takes up to **15 probes** (`O(n)`).

### 3.5 Single-Source-of-Truth Win Evaluation (`evaluateWinCondition`)

- **`all_lit`:** All non-optional lamps in `level.goals` are in `litLampIds`.
- **`at_least(minLit)`:** Count of lit non-optional lamps `>= minLit`.
- **`exact_state`:** Every non-optional lamp satisfies `isLit === lamp.targetLit` (else `WRONG_LAMP_STATE`).
- **`dynamic_count(truth, alsoReachExit)`:** Computes `expected` strictly from engine-owned ground truth:
  - `"input"` → `const raw = inputTape[truth.index]; if (raw === undefined || Number.isNaN(Number(raw))) return FAIL("INCOMPLETE_GOALS");`
  - `"shards_total"` → count of `type === "shard"` tiles in the effective level layout.
  - `"oracle_expected"` → `options.oracleCase?.expectedLitCount ?? level.goals.length`.
- **`reach_exit`:** Robot ends on `type === "exit"` (else `EXIT_NOT_REACHED`).
- **`whisper_speech`:** Evaluates the **last** `SpokenRecord` at the Whisper Gate (prevents brute-force spam; must match proximity & normalized target; plus `exact_state` if `alsoExactState`).
- **`hybrid`:** Evaluates `primary` for `WIN` (`1★`), and reports `optionalLampsLit` / `optionalLampsTotal` (derived from `GoalLamp.optional: true`) in `winMetrics`.

---

## 4. AST Walkers, History, Scoring & Codegen Updates

1. **`shared/engine/ast.ts`:** Update all 8 tree walkers (`createProgramBlock`, `countBlocks`, `findBlockById`, `removeBlockById`, `cloneProgramBlock`, `insertBlockIntoContainer(blocks, containerId, newBlock, branch?: "then" | "else")`, `updateBlockById`, `hasDirectRecursionWithoutGuard`) to handle all 12 AST nodes and traverse both `children` and `elseChildren`.
2. **`shared/engine/history.ts`:** Update `canonicalizeBlock` to serialize all 12 v2 block types, expressions (`count`, `condition`, `value`, `op`, `delta`, `target`, `arg`), and `elseChildren` so Undo/Redo never drops edits.
3. **`shared/engine/scoring.ts`:**
   - Remove static AST `requireBlock` check.
   - Evaluate `sealRules[]` strictly from runtime metrics (`blocks`, `steps`, `optionalLampsLit`, `optionalLampsTotal`, `oracleSuite`).
   - On Oracle levels with user input (e.g., Lv 26), evaluate `swift` (`maxSteps`) and `stepsBonus` against the **Oracle cases** (prevents typing `1` to cheese `Swift`).
   - On `hybrid` levels, each lit optional lamp grants `+150` bonus points and adds `level.bonusStepAllowance ?? 6` steps to `parSteps` so optional exploration raises stars instead of penalizing them.
4. **`shared/engine/codegen.ts`:** Full 4-language (`pseudo-fr`, `pseudo-en`, `python`, `javascript`) emission for all 12 AST nodes, `IF_ELSE`, `WHILE`, `VAR_*` (`A = A // 2` / `Math.floor(A / 2)`), `INPUT_*`, `OUTPUT_SAY`, and `PROC 1(n)`.
5. **`shared/engine/solver.ts`:** Deprecate legacy BFS solver for v2 levels in favor of `sampleSolutions` + `runOracleSuite` (Mario Maker Clear Check in `/builder`).

---

## 5. Subsystem Integration Boundaries

| Subsystem                                                                           | Concrete Contract & Required Updates                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| :---------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`app/stores/game.ts` & `useExecution.ts`**                                        | Delete `store.isWin` getter (`game.ts:92`) and duplicate check (`useExecution.ts:132`). Add `vars`, `shardsCollected`, `inputTape`, `pendingPrompt`, `promptFrameIndex`, `promptTriggeredByStep`, `spokenBubble`, `oracleState`. Update `InsertTarget` with `branch?: "then"                                                                                                                                                                                                                                                                                     | "else"`. Update `clearTraceState()`to reset`inputTape`, `pendingPrompt`, `vars`, `shardsCollected`, `spokenBubble`, and `oracleState`. Guard `stepForward`when hitting`WAITING_FOR_INPUT`. |
| **`shared/schemas/progress.zod.ts` & `app/stores/progress.ts`**                     | Bump `CURRENT_SAVE_VERSION` to `2`. Add `runicSeals: RunicSealKind[]` (`"swift" \| "compact" \| "architect"`) alongside `bigOSeal?: BigOSeal` on `LevelProgressSchema`, with a v1→v2 migration defaulting `runicSeals: []`.                                                                                                                                                                                                                                                                                                                                      |
| **`shared/ports/stage.port.ts` & `GameViewport.vue`**                               | Replace `litGoals: Position[]` with `litLampIds: string[]`, add `vars`, `shardsCollected`, `spokenBubble`, and `floor` on `selectedTilePos`. Update `GameViewport.vue` HTML/CSS-transform renderer: `:key="${tile.x}-${tile.y}-${tile.floor}"`, floor-aware `robotStyle` / `isGoalCell` / `isGoalLit`, widened `zIndex = (x + y) * 100 + floor * 20 + height * 4` (robot `+2`, beacon `+3`), translucent cutaway arches (`cutaway: true`), and rectangular `fitScale` from `(gridWidth + gridHeight)`.                                                           |
| **`shared/engine/phonetic.ts`**                                                     | Pure zero-latency FR/EN homophone & number normalizer for opt-in `LISTEN` (`"deux"/"de" -> 2`, `"trois"/"toi" -> 3`, `"two"/"to" -> 2`, `"four"/"for" -> 4`, `"avance"/"avancer" -> "avance"`), merged with per-`InputSpec` `aliases`.                                                                                                                                                                                                                                                                                                                           |
| **`shared/ports/audio.port.ts`, `modules/audio-engine` & `server/api/tts.post.ts`** | Extend `SoundId` with `crack`, `shard`, `if_true`, `if_false`, `crystal`, `whisper_unlock`, `light_off`. Serve static Gemini SFX/ambience + pre-baked Voipi phrasebook (`0..20` + rune words) from `public/audio/`. Implement `server/api/tts.post.ts` (length ≤ 80 chars, allowlist/profanity filter, rate-limited) cached via Cloudflare Cache API (`caches.default`) by `sha256(lang + normalizedText)` so zero extra Wrangler bindings are required for initial deploy. Mute Voipi TTS during `4×` Oracle Echoes; speak at most 1 diagnostic on Oracle fail. |
| **`/builder` & CI Validation**                                                      | Export `validateTwoFloorVisibility(level)` in `shared/engine/tiles.ts` (enforces no completely occluded walkable `F0` tiles and no `F0 H0` directly under a `F1 H2` stair entry). Upgrade `/builder` publish to **Mario Maker Clear Check** (runs `runProgram` + `runOracleSuite`, auto-computing verified `parCommands` & `parSteps`).                                                                                                                                                                                                                          |
