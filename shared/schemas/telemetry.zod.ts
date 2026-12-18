import { z } from "zod";
import { LegacyWorldIdSchema } from "./world.zod";

const BaseTelemetryFields = {
  levelId: z.number().int().min(1),
  worldId: LegacyWorldIdSchema.optional(),
  timestamp: z.string(),
  attempt: z.number().int().min(1),
};

export const LevelStartTelemetrySchema = z.object({
  type: z.literal("level_start"),
  ...BaseTelemetryFields,
});

export const LevelFailTelemetrySchema = z.object({
  type: z.literal("level_fail"),
  ...BaseTelemetryFields,
  reason: z.string().optional(),
});

export const LevelCompleteTelemetrySchema = z.object({
  type: z.literal("level_complete"),
  ...BaseTelemetryFields,
  stars: z.number().int().min(1).max(3).optional(),
  score: z.number().int().min(0).optional(),
});

export const TelemetryEventSchema = z.discriminatedUnion("type", [
  LevelStartTelemetrySchema,
  LevelFailTelemetrySchema,
  LevelCompleteTelemetrySchema,
]);

export type LevelStartTelemetry = z.infer<typeof LevelStartTelemetrySchema>;
export type LevelFailTelemetry = z.infer<typeof LevelFailTelemetrySchema>;
export type LevelCompleteTelemetry = z.infer<typeof LevelCompleteTelemetrySchema>;
export type TelemetryEvent = z.infer<typeof TelemetryEventSchema>;
