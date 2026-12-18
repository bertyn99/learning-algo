import type { CloudSyncResponse } from "#shared/schemas/cloudProgress.zod";
import { createError, defineEventHandler, readBody } from "h3";
import { CloudSyncRequestSchema } from "#shared/schemas/cloudProgress.zod";
import {
  findUserBySessionToken,
  getSessionTokenFromCookie,
  mergeAndUpdateUserProgress,
  toCloudUserSummary,
} from "../../utils/cloudProgressDb";

export default defineEventHandler(async (event): Promise<CloudSyncResponse> => {
  const token = getSessionTokenFromCookie(event);
  if (!token) {
    throw createError({
      statusCode: 401,
      statusMessage: "UNAUTHORIZED",
      message: "Not signed in",
    });
  }

  const user = await findUserBySessionToken(event, token);
  if (!user) {
    throw createError({
      statusCode: 401,
      statusMessage: "UNAUTHORIZED",
      message: "Session expired",
    });
  }

  const rawBody = await readBody(event);
  const parsed = CloudSyncRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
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

  return {
    ok: true,
    user: toCloudUserSummary(record),
    progress: mergedProgress,
  };
});
