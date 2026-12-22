import type { CloudSyncResponse } from "#shared/schemas/cloudProgress.zod";
import { createError, defineEventHandler, readBody } from "h3";
import { useLogger } from "evlog/nitro";
import { CloudSyncRequestSchema } from "#shared/schemas/cloudProgress.zod";
import {
  findUserBySessionToken,
  getSessionTokenFromCookie,
  mergeAndUpdateUserProgress,
  toCloudUserSummary,
} from "../../utils/cloudProgressDb";

export default defineEventHandler(async (event): Promise<CloudSyncResponse> => {
  const log = useLogger(event);
  const token = getSessionTokenFromCookie(event);
  if (!token) {
    log.set({ cloud: { action: "sync", outcome: "no_session" } });
    throw createError({
      statusCode: 401,
      statusMessage: "UNAUTHORIZED",
      message: "Not signed in",
    });
  }

  const user = await findUserBySessionToken(event, token);
  if (!user) {
    log.set({ cloud: { action: "sync", outcome: "session_expired" } });
    throw createError({
      statusCode: 401,
      statusMessage: "UNAUTHORIZED",
      message: "Session expired",
    });
  }

  const rawBody = await readBody(event);
  const parsed = CloudSyncRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    log.set({ cloud: { action: "sync", outcome: "invalid_payload" } });
    throw createError({
      statusCode: 400,
      statusMessage: "INVALID_PROGRESS",
      message: "Invalid progress payload",
    });
  }

  const { record, mergedProgress } = await mergeAndUpdateUserProgress(
    event,
    user,
    parsed.data.progress,
  );

  log.set({
    cloud: {
      action: "sync",
      outcome: "synced",
      levels: Object.keys(mergedProgress.levels).length,
      streak: mergedProgress.streak.count,
    },
  });

  return {
    ok: true,
    user: toCloudUserSummary(record),
    progress: mergedProgress,
  };
});
