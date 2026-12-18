import { createError, defineEventHandler, readBody } from "h3";
import {
  CloudConnectRequestSchema,
  type CloudConnectResponse,
} from "#shared/schemas/cloudProgress.zod";
import { createDefaultProgressSave } from "#shared/schemas/progress.zod";
import {
  createUserWithProgress,
  findUserByUsername,
  generateSessionToken,
  mergeAndUpdateUserProgress,
  setSessionCookie,
  toCloudUserSummary,
  verifyPin,
} from "../../utils/cloudProgressDb";

export default defineEventHandler(async (event): Promise<CloudConnectResponse> => {
  const rawBody = await readBody(event);
  const parsed = CloudConnectRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "INVALID_CREDENTIALS",
      message: parsed.error.issues[0]?.message ?? "Invalid username or PIN",
    });
  }

  const { username, pin, localProgress } = parsed.data;
  const incomingProgress = localProgress ?? createDefaultProgressSave();
  const existing = await findUserByUsername(event, username);

  if (!existing) {
    const token = generateSessionToken();
    const created = await createUserWithProgress(event, {
      username,
      pin,
      progress: incomingProgress,
      sessionToken: token,
    });
    setSessionCookie(event, token);
    return {
      ok: true,
      created: true,
      user: toCloudUserSummary(created),
      progress: incomingProgress,
    };
  }

  const pinMatches = await verifyPin(pin, existing.pin_hash);
  if (!pinMatches) {
    throw createError({
      statusCode: 401,
      statusMessage: "INVALID_PIN",
      message: "Incorrect PIN for this username",
    });
  }

  const token = generateSessionToken();
  const { record, mergedProgress } = await mergeAndUpdateUserProgress(
    event,
    existing,
    incomingProgress,
    token,
  );
  setSessionCookie(event, token);

  return {
    ok: true,
    created: false,
    user: toCloudUserSummary(record),
    progress: mergedProgress,
  };
});
