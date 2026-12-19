import type { AudioPort } from "#shared/ports/audio.port";
import type { WorldId } from "~/types/game";
import { ref } from "vue";

const AUDIO_STORAGE_KEY = "algorune_audio_settings_v1";

interface PersistedAudioSettings {
  muted: boolean;
  volume: number;
  ambientEnabled: boolean;
}

const muted = ref(false);
const volume = ref(0.65);
const ambientEnabled = ref(true);
const initialized = ref(false);
let currentAmbientWorld: WorldId | null = null;
let currentIntensity = 0;
let currentDucked = false;

function getGameAudio(): AudioPort | null {
  if (typeof tryUseNuxtApp === "function") {
    try {
      const nuxtApp = tryUseNuxtApp();
      if (nuxtApp && "$gameAudio" in nuxtApp && nuxtApp.$gameAudio) {
        return nuxtApp.$gameAudio as AudioPort;
      }
    } catch {
      // Ignore outside Nuxt context
    }
  }
  return null;
}

function persistSettings(): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    const payload: PersistedAudioSettings = {
      muted: muted.value,
      volume: volume.value,
      ambientEnabled: ambientEnabled.value,
    };
    window.localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / privacy errors
  }
}

function syncAudioAdapter(): void {
  const audio = getGameAudio();
  if (!audio) {
    return;
  }
  audio.setVolume(volume.value);
  audio.setMuted(muted.value);
  audio.setAmbientMuted(!ambientEnabled.value);
  audio.setMusicIntensity(currentIntensity);
  audio.setMusicDucked(currentDucked);
  if (ambientEnabled.value && !muted.value && currentAmbientWorld) {
    audio.startAmbient(currentAmbientWorld);
  } else if (!ambientEnabled.value) {
    audio.stopAmbient();
  }
}

/**
 * Shared reactive audio settings persisted in localStorage and synchronized
 * with the WebAudio engine (master mute/volume, biome ambient loops, companion TTS).
 */
export const useAudioSettings = () => {
  function init(): void {
    if (initialized.value || typeof window === "undefined") {
      return;
    }
    initialized.value = true;
    try {
      const raw = window.localStorage.getItem(AUDIO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedAudioSettings>;
        if (typeof parsed.muted === "boolean") muted.value = parsed.muted;
        if (typeof parsed.volume === "number" && Number.isFinite(parsed.volume)) {
          volume.value = Math.max(0, Math.min(1, parsed.volume));
        }
        if (typeof parsed.ambientEnabled === "boolean") {
          ambientEnabled.value = parsed.ambientEnabled;
        }
      }
    } catch {
      // Keep defaults on malformed JSON
    }
    syncAudioAdapter();
  }

  function setMuted(next: boolean): void {
    muted.value = next;
    persistSettings();
    syncAudioAdapter();
  }

  function toggleMuted(): void {
    setMuted(!muted.value);
  }

  function setVolume(next: number): void {
    const clamped = Math.max(0, Math.min(1, next));
    volume.value = clamped;
    if (clamped > 0 && muted.value) {
      muted.value = false;
    }
    persistSettings();
    syncAudioAdapter();
  }

  function setAmbientEnabled(next: boolean): void {
    ambientEnabled.value = next;
    persistSettings();
    syncAudioAdapter();
  }

  function toggleAmbient(): void {
    setAmbientEnabled(!ambientEnabled.value);
  }

  function setBiomeAmbient(worldId: WorldId | null): void {
    currentAmbientWorld = worldId;
    const audio = getGameAudio();
    if (!audio) {
      return;
    }
    if (!worldId || !ambientEnabled.value || muted.value) {
      audio.stopAmbient();
      return;
    }
    audio.startAmbient(worldId);
    audio.setMusicIntensity(currentIntensity);
    audio.setMusicDucked(currentDucked);
  }

  function setMusicIntensity(intensity: number): void {
    currentIntensity = Math.max(0, Math.min(1, intensity));
    getGameAudio()?.setMusicIntensity(currentIntensity);
  }

  function setMusicDucked(ducked: boolean): void {
    currentDucked = ducked;
    getGameAudio()?.setMusicDucked(ducked);
  }

  return {
    muted,
    volume,
    ambientEnabled,
    init,
    setMuted,
    toggleMuted,
    setVolume,
    setAmbientEnabled,
    toggleAmbient,
    setBiomeAmbient,
    setMusicIntensity,
    setMusicDucked,
  };
};
