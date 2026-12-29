import { defineNuxtPlugin } from "#imports";
import { useAudioSettings } from "~/composables/useAudioSettings";
import { usePreferences } from "~/composables/usePreferences";
import { useProgressStore } from "~/stores/progress";

/**
 * Non-blocking client bootstrap: hydrates local audio settings (fixing muted state on `/worlds`)
 * and kicks off local + cloud progress sync once regardless of landing route.
 * Never awaits network fetches so hydration / TTI are never stalled offline.
 */
export default defineNuxtPlugin(() => {
  if (typeof window === "undefined") {
    return;
  }

  const audioSettings = useAudioSettings();
  audioSettings.init();

  const preferences = usePreferences();
  preferences.init();

  const progressStore = useProgressStore();
  void progressStore
    .load()
    .then(() => {
      if (!progressStore.cloudChecked) {
        void progressStore.checkCloudSession();
      }
    })
    .catch(() => {
      // Keep app usable if local storage bootstrap fails
    });
});
