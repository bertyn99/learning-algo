import { getActivePinia } from "pinia";

const fallbackScope = {};

/**
 * Returns a stable scope key per runtime instance:
 * - NuxtApp on Nuxt client/SSR (prevents Cloudflare Workers isolate cross-request leaks)
 * - Active Pinia instance in Pinia-backed Vitest suites
 * - Module fallback only in plain standalone unit tests without Nuxt/Pinia
 */
export function getClientScopeKey(): object {
  if (typeof tryUseNuxtApp === "function") {
    try {
      const nuxtApp = tryUseNuxtApp();
      if (nuxtApp) {
        return nuxtApp;
      }
    } catch {
      // Ignore outside Nuxt setup context
    }
  }
  return getActivePinia() ?? fallbackScope;
}
