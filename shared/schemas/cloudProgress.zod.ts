import { z } from "zod";
import { ProgressSaveSchema } from "./progress.zod";

export const UsernameSchema = z
  .string()
  .trim()
  .min(2, "Username must be at least 2 characters")
  .max(20, "Username must be at most 20 characters")
  .regex(/^[a-zA-Z0-9_-]+$/, "Letters, numbers, _ and - only");

export const PinSchema = z
  .string()
  .trim()
  .regex(/^\d{4}$/, "PIN must be exactly 4 digits");

export const CloudConnectRequestSchema = z.object({
  username: UsernameSchema,
  pin: PinSchema,
  localProgress: ProgressSaveSchema.optional(),
});

export const CloudSyncRequestSchema = z.object({
  progress: ProgressSaveSchema,
});

export const CloudUserSummarySchema = z.object({
  id: z.string(),
  username: z.string(),
  totalPoints: z.number().int().min(0),
  totalStars: z.number().int().min(0),
  completedLevels: z.number().int().min(0),
  runicSealsCount: z.number().int().min(0),
  achievementsCount: z.number().int().min(0).default(0),
  updatedAt: z.string(),
});

export type CloudUserSummary = z.infer<typeof CloudUserSummarySchema>;

export const CloudConnectResponseSchema = z.object({
  ok: z.literal(true),
  created: z.boolean(),
  user: CloudUserSummarySchema,
  progress: ProgressSaveSchema,
});

export const CloudMeResponseSchema = z.union([
  z.object({
    connected: z.literal(false),
  }),
  z.object({
    connected: z.literal(true),
    user: CloudUserSummarySchema,
    progress: ProgressSaveSchema,
  }),
]);

export const CloudSyncResponseSchema = z.object({
  ok: z.literal(true),
  user: CloudUserSummarySchema,
  progress: ProgressSaveSchema,
});

export type CloudConnectResponse = z.infer<typeof CloudConnectResponseSchema>;
export type CloudMeResponse = z.infer<typeof CloudMeResponseSchema>;
export type CloudSyncResponse = z.infer<typeof CloudSyncResponseSchema>;
