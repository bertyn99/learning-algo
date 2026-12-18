import type { CloudMeResponse } from "#shared/schemas/cloudProgress.zod";
import { defineEventHandler } from "h3";
import {
  findUserBySessionToken,
  getSessionTokenFromCookie,
  parseStoredProgress,
  toCloudUserSummary,
} from "../../utils/cloudProgressDb";

export default defineEventHandler(async (event): Promise<CloudMeResponse> => {
  const token = getSessionTokenFromCookie(event);
  if (!token) {
    return { connected: false };
  }

  const user = await findUserBySessionToken(event, token);
  if (!user) {
    return { connected: false };
  }

  return {
    connected: true,
    user: toCloudUserSummary(user),
    progress: parseStoredProgress(user.progress_json),
  };
});
