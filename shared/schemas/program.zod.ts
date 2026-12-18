import type { RuneGlyph } from "./world.zod";
import { z } from "zod";
import { RuneGlyphSchema } from "./world.zod";

export const NumberCrystalSchema = z.enum(["A", "B"]);
export const WordCrystalSchema = z.enum(["E"]);
export const CrystalSlotSchema = z.enum(["A", "B", "E"]);

export interface MemoryState {
  A: number;
  B: number;
  E: string;
}

export const NumberExprSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("literal"), value: z.number().int().min(-999).max(999) }),
  z.object({ kind: z.literal("var"), slot: NumberCrystalSchema }),
  z.object({ kind: z.literal("param") }),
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

export type NumberCrystal = z.infer<typeof NumberCrystalSchema>;
export type WordCrystal = z.infer<typeof WordCrystalSchema>;
export type CrystalSlot = z.infer<typeof CrystalSlotSchema>;
export type NumberExpr = z.infer<typeof NumberExprSchema>;
export type WordExpr = z.infer<typeof WordExprSchema>;
export type SayExpr = z.infer<typeof SayExprSchema>;
export type NumCompareOp = z.infer<typeof NumCompareOpSchema>;
export type WordCompareOp = z.infer<typeof WordCompareOpSchema>;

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

export const PrimitiveCommandSchema = z.enum(["MOVE", "TURN_L", "TURN_R", "JUMP", "LIGHT"]);
export type PrimitiveCommand = z.infer<typeof PrimitiveCommandSchema>;

export const PaletteTokenSchema = z.enum([
  "MOVE",
  "TURN_L",
  "TURN_R",
  "JUMP",
  "LIGHT",
  "LOOP",
  "IF_RUNE",
  "IF_ELSE",
  "VAR_READ",
  "VAR_SET",
  "VAR_CHANGE",
  "LOOP_VAR",
  "IF_COMPARE",
  "WHILE",
  "INPUT_ASK",
  "INPUT_LISTEN",
  "IF_WORD",
  "OUTPUT_SAY",
  "PROC_1",
  "PROC_1_ARG",
  "BOOL_OPS",
  "VAR_DIV2",
]);

export type PaletteToken = z.infer<typeof PaletteTokenSchema>;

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

export type BlockType = ProgramBlock["type"];

export const ProgramBlockSchema: z.ZodType<ProgramBlock> = z.discriminatedUnion("type", [
  z.object({
    id: z.string(),
    type: z.literal("COMMAND"),
    command: PrimitiveCommandSchema,
  }),
  z.object({
    id: z.string(),
    type: z.literal("PROC_CALL"),
    proc: z.literal("P1"),
    arg: NumberExprSchema.optional(),
  }),
  z.object({
    id: z.string(),
    type: z.literal("LOOP"),
    count: NumberExprSchema,
    get children(): z.ZodArray<z.ZodType<ProgramBlock>> {
      return z.array(ProgramBlockSchema);
    },
  }),
  z.object({
    id: z.string(),
    type: z.literal("WHILE"),
    condition: ConditionExprSchema,
    get children(): z.ZodArray<z.ZodType<ProgramBlock>> {
      return z.array(ProgramBlockSchema);
    },
  }),
  z.object({
    id: z.string(),
    type: z.literal("IF_ELSE"),
    condition: ConditionExprSchema,
    get children(): z.ZodArray<z.ZodType<ProgramBlock>> {
      return z.array(ProgramBlockSchema);
    },
    get elseChildren(): z.ZodOptional<z.ZodArray<z.ZodType<ProgramBlock>>> {
      return z.array(ProgramBlockSchema).optional();
    },
  }),
  z.object({
    id: z.string(),
    type: z.literal("VAR_SET"),
    target: NumberCrystalSchema,
    value: NumberExprSchema,
  }),
  z.object({
    id: z.string(),
    type: z.literal("VAR_CHANGE"),
    target: NumberCrystalSchema,
    op: z.enum(["add", "sub"]).default("add"),
    delta: NumberExprSchema,
  }),
  z.object({
    id: z.string(),
    type: z.literal("VAR_READ"),
    target: CrystalSlotSchema,
  }),
  z.object({
    id: z.string(),
    type: z.literal("VAR_DIV2"),
    target: NumberCrystalSchema,
  }),
  z.object({
    id: z.string(),
    type: z.literal("INPUT_ASK"),
    target: CrystalSlotSchema,
  }),
  z.object({
    id: z.string(),
    type: z.literal("INPUT_LISTEN"),
    target: CrystalSlotSchema,
  }),
  z.object({
    id: z.string(),
    type: z.literal("OUTPUT_SAY"),
    value: SayExprSchema,
  }),
]);

export const LevelProgramSchema = z.object({
  main: z.array(ProgramBlockSchema),
  proc1: z.array(ProgramBlockSchema).optional(),
});

export type LevelProgram = z.infer<typeof LevelProgramSchema>;
