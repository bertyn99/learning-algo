import type { H3Event } from "h3";

/**
 * Checks whether an env flag string or boolean enables the admin level builder.
 * Accepts `1` or `true` (case-insensitive, trimmed).
 */
export function parseAdminBuilderFlag(raw: string | boolean | undefined | null): boolean {
  if (raw === true) {
    return true;
  }
  if (typeof raw !== "string") {
    return false;
  }
  const normalized = raw.trim().toLowerCase();
  return normalized === "1" || normalized === "true";
}

/**
 * Returns true when the server was started with ADMIN_BUILDER_LEVEL=1 or true
 * (or NUXT_ADMIN_BUILDER_LEVEL=1 / true via Nuxt runtimeConfig).
 */
export function isAdminBuilderEnabled(event: H3Event): boolean {
  const runtimeFlag = useRuntimeConfig(event).adminBuilderLevel as string | boolean | undefined;
  const envFlag = typeof process !== "undefined" ? process.env.ADMIN_BUILDER_LEVEL : undefined;
  return parseAdminBuilderFlag(envFlag) || parseAdminBuilderFlag(runtimeFlag);
}
