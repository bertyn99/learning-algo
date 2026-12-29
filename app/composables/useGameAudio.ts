import type { AudioPort } from "#shared/ports/audio.port";

/**
 * Resolves the active `$gameAudio` adapter safely across Nuxt client, SSR, and standalone Vitest tests.
 */
export function useGameAudio(): AudioPort | null {
  if (typeof tryUseNuxtApp !== "function") {
    return null;
  }
  try {
    const nuxtApp = tryUseNuxtApp();
    if (nuxtApp && "$gameAudio" in nuxtApp && nuxtApp.$gameAudio) {
      return nuxtApp.$gameAudio as AudioPort;
    }
  } catch {
    // Fallback outside Nuxt context
  }
  return null;
}
