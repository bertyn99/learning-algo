import { useOnline } from "@vueuse/core";
import { ref } from "vue";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const deferredPrompt = ref<BeforeInstallPromptEvent | null>(null);
const canInstall = ref(false);
const isInstalled = ref(false);

export function setDeferredInstallPrompt(event: BeforeInstallPromptEvent | null): void {
  deferredPrompt.value = event;
  canInstall.value = event !== null;
}

export function markAppInstalled(): void {
  deferredPrompt.value = null;
  canInstall.value = false;
  isInstalled.value = true;
}

/**
 * Exposes reactive online/offline state and PWA install prompt controls.
 */
export const usePwaOffline = () => {
  const isOnline = useOnline();

  async function promptInstall(): Promise<boolean> {
    const promptEvent = deferredPrompt.value;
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
    canInstall,
    isInstalled,
    promptInstall,
  };
};
