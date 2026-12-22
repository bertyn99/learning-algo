import type { CloudMeResponse } from "#shared/schemas/cloudProgress.zod";
import { defineEventHandler } from "h3";
import { useLogger } from "evlog/nitro";
import {
  findUserBySessionToken,
  getSessionTokenFromCookie,
  parseStoredProgress,
  toCloudUserSummary,
} from "../../utils/cloudProgressDb";

export default defineEventHandler(async (event): Promise<CloudMeResponse> => {
  const log = useLogger(event);
  const token = getSessionTokenFromCookie(event);
  if (!token) {
    log.set({ cloud: { action: "me", outcome: "no_session" } });
    return { connected: false };
  }

  const user = await findUserBySessionToken(event, token);
  if (!user) {
    log.set({ cloud: { action: "me", outcome: "session_expired" } });
    return { connected: false };
  }

  log.set({ cloud: { action: "me", outcome: "connected" } });

  return {
    connected: true,
    user: toCloudUserSummary(user),
    progress: parseStoredProgress(user.progress_json),
  };
});
