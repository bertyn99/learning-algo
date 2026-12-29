export interface SafeToastApi {
  add: (payload: Record<string, unknown>) => void;
}

const noopToast: SafeToastApi = {
  add: () => {},
};

/**
 * Returns Nuxt UI's `useToast()` when available, or a no-op stub in standalone unit tests.
 */
export function useSafeToast(): SafeToastApi {
  if (typeof useToast === "function") {
    try {
      return useToast() as unknown as SafeToastApi;
    } catch {
      // Fallback outside Nuxt UI context
    }
  }
  return noopToast;
}
