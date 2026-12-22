import { createError, defineEventHandler, readBody } from "h3";
import { useLogger } from "evlog/nitro";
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
import { checkPinRateLimit, recordPinFailure, resetPinFailures } from "../../utils/pinRateLimit";

export default defineEventHandler(async (event): Promise<CloudConnectResponse> => {
  const log = useLogger(event);
  const rawBody = await readBody(event);
  const parsed = CloudConnectRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    log.set({ cloud: { action: "connect", outcome: "invalid_payload" } });
    throw createError({
      statusCode: 400,
      statusMessage: "INVALID_CREDENTIALS",
      message: parsed.error.issues[0]?.message ?? "Invalid username or PIN",
    });
  }

  // Never log the username, PIN or progress body: only coarse outcomes
  const { username, pin, localProgress } = parsed.data;
  const rateLimit = checkPinRateLimit(event, username);
  if (!rateLimit.allowed) {
    log.set({ cloud: { action: "connect", outcome: "rate_limited" } });
    throw createError({
      statusCode: 429,
      statusMessage: "TOO_MANY_ATTEMPTS",
      message: "Too many PIN attempts. Please wait before trying again.",
    });
  }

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
    log.set({
      cloud: {
        action: "connect",
        outcome: "created",
        levels: Object.keys(incomingProgress.levels).length,
      },
    });
    return {
      ok: true,
      created: true,
      user: toCloudUserSummary(created),
      progress: incomingProgress,
    };
  }

  const pinMatches = await verifyPin(pin, existing.pin_hash);
  if (!pinMatches) {
    recordPinFailure(event, username);
    log.set({ cloud: { action: "connect", outcome: "invalid_pin" } });
    throw createError({
      statusCode: 401,
      statusMessage: "INVALID_PIN",
      message: "Incorrect PIN for this username",
    });
  }

  resetPinFailures(username);
  const token = generateSessionToken();
  const { record, mergedProgress } = await mergeAndUpdateUserProgress(
    event,
    existing,
    incomingProgress,
    token,
  );
  setSessionCookie(event, token);
  log.set({
    cloud: {
      action: "connect",
      outcome: "signed_in",
      levels: Object.keys(mergedProgress.levels).length,
    },
  });

  return {
    ok: true,
    created: false,
    user: toCloudUserSummary(record),
    progress: mergedProgress,
  };
});
