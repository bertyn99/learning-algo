import type { Ref, ShallowRef } from "vue";
import { useOnline } from "@vueuse/core";
import { readonly, shallowRef } from "vue";
import { getClientScopeKey } from "~/utils/appScope";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface PwaState {
  deferredPrompt: ShallowRef<BeforeInstallPromptEvent | null>;
  canInstall: ShallowRef<boolean>;
  isInstalled: ShallowRef<boolean>;
  isOnline: Ref<boolean> | null;
}

const statesByScope = new WeakMap<object, PwaState>();

function getPwaState(): PwaState {
  const key = getClientScopeKey();
  let state = statesByScope.get(key);
  if (!state) {
    state = {
      deferredPrompt: shallowRef<BeforeInstallPromptEvent | null>(null),
      canInstall: shallowRef(false),
      isInstalled: shallowRef(false),
      isOnline: null,
    };
    statesByScope.set(key, state);
  }
  return state;
}

export function setDeferredInstallPrompt(event: BeforeInstallPromptEvent | null): void {
  if (typeof window === "undefined") {
    return;
  }
  const state = getPwaState();
  state.deferredPrompt.value = event;
  state.canInstall.value = event !== null;
}

export function markAppInstalled(): void {
  if (typeof window === "undefined") {
    return;
  }
  const state = getPwaState();
  state.deferredPrompt.value = null;
  state.canInstall.value = false;
  state.isInstalled.value = true;
}

/**
 * Exposes reactive online/offline state and PWA install prompt controls.
 * Scoped per runtime instance so native `Event` objects are never deep-proxied or shared across SSR.
 */
export const usePwaOffline = () => {
  const state = getPwaState();
  if (!state.isOnline) {
    state.isOnline = useOnline();
  }
  const isOnline = readonly(state.isOnline);

  async function promptInstall(): Promise<boolean> {
    const promptEvent = state.deferredPrompt.value;
    if (!promptEvent) {
      return false;
    }
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === "accepted") {
        markAppInstalled();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  return {
    isOnline,
    canInstall: readonly(state.canInstall),
    isInstalled: readonly(state.isInstalled),
    promptInstall,
  };
};
