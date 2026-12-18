import type { AudioPort } from "#shared/ports/audio.port";
import { defineNuxtPlugin, useRuntimeConfig } from "#imports";
import { SilentAudioAdapter } from "./adapters/silent.adapter";
import { WebAudioAdapter } from "./adapters/webaudio.adapter";

function hasWebAudioSupport(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  if (typeof navigator !== "undefined" && navigator.webdriver === true) {
    return false;
  }
  return "AudioContext" in window || "webkitAudioContext" in window;
}

export default defineNuxtPlugin(() => {
  const config = useRuntimeConfig();
  const audioConfig = config.public.logicbotAudio as { driver?: "webaudio" | "silent" } | undefined;
  const driver = audioConfig?.driver ?? "webaudio";

  const gameAudio: AudioPort =
    driver === "silent" || !hasWebAudioSupport() ? new SilentAudioAdapter() : new WebAudioAdapter();

  return {
    provide: {
      gameAudio,
    },
  };
});
