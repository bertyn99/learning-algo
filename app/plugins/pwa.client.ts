import { defineNuxtPlugin } from "#imports";
import { markAppInstalled, setDeferredInstallPrompt } from "~/composables/usePwaOffline";
import { useProgressStore } from "~/stores/progress";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export default defineNuxtPlugin(() => {
  if (typeof window === "undefined") {
    return;
  }

  // Detect already-installed standalone PWA mode
  if (window.matchMedia?.("(display-mode: standalone)").matches) {
    markAppInstalled();
  }

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    setDeferredInstallPrompt(event as BeforeInstallPromptEvent);
  });

  window.addEventListener("appinstalled", () => {
    markAppInstalled();
  });

  // Auto-sync queued cloud progress whenever connectivity returns
  window.addEventListener("online", () => {
    const progressStore = useProgressStore();
    if (progressStore.cloudUser && progressStore.pendingCloudSync) {
      void progressStore.syncCloud();
    } else if (!progressStore.cloudChecked) {
      void progressStore.checkCloudSession();
    }
  });
});
