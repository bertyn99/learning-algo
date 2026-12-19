import type { AudioPort } from "#shared/ports/audio.port";
import { defineNuxtPlugin, useRuntimeConfig } from "#imports";
import { NkzwAudioAdapter } from "./adapters/nkzw.adapter";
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
  const audioConfig = config.public.logicbotAudio as
    | { driver?: "nkzw" | "webaudio" | "silent" }
    | undefined;
  const driver = audioConfig?.driver ?? "nkzw";

  const gameAudio: AudioPort =
    driver === "silent" || !hasWebAudioSupport()
      ? new SilentAudioAdapter()
      : driver === "webaudio"
        ? new WebAudioAdapter()
        : new NkzwAudioAdapter();

  return {
    provide: {
      gameAudio,
    },
  };
});
