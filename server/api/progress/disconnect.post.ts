import { defineEventHandler } from "h3";
import {
  clearSessionCookie,
  clearUserSessionInDb,
  findUserBySessionToken,
  getSessionTokenFromCookie,
} from "../../utils/cloudProgressDb";

export default defineEventHandler(async (event): Promise<{ ok: true }> => {
  const token = getSessionTokenFromCookie(event);
  if (token) {
    const user = await findUserBySessionToken(event, token);
    if (user) {
      await clearUserSessionInDb(event, user);
    }
  }
  clearSessionCookie(event);
  return { ok: true };
});
