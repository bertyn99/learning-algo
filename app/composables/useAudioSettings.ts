import type { ShallowRef } from "vue";
import type { WorldId } from "~/types/game";
import { readonly, shallowRef } from "vue";
import { useGameAudio } from "~/composables/useGameAudio";
import { getClientScopeKey } from "~/utils/appScope";

const AUDIO_STORAGE_KEY = "algorune_audio_settings_v1";

interface PersistedAudioSettings {
  muted: boolean;
  volume: number;
  sfxVolume?: number;
  musicVolume?: number;
  voiceVolume?: number;
  ambientEnabled: boolean;
}

interface AudioSettingsState {
  muted: ShallowRef<boolean>;
  volume: ShallowRef<number>;
  sfxVolume: ShallowRef<number>;
  musicVolume: ShallowRef<number>;
  voiceVolume: ShallowRef<number>;
  ambientEnabled: ShallowRef<boolean>;
  initialized: boolean;
  currentAmbientWorld: WorldId | null;
  currentIntensity: number;
  currentDucked: boolean;
}

const statesByScope = new WeakMap<object, AudioSettingsState>();

function getAudioState(): AudioSettingsState {
  const key = getClientScopeKey();
  let state = statesByScope.get(key);
  if (!state) {
    state = {
      muted: shallowRef(false),
      volume: shallowRef(0.65),
      sfxVolume: shallowRef(1),
      musicVolume: shallowRef(1),
      voiceVolume: shallowRef(1),
      ambientEnabled: shallowRef(true),
      initialized: false,
      currentAmbientWorld: null,
      currentIntensity: 0,
      currentDucked: false,
    };
    statesByScope.set(key, state);
  }
  return state;
}

function persistSettings(state: AudioSettingsState): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    const payload: PersistedAudioSettings = {
      muted: state.muted.value,
      volume: state.volume.value,
      sfxVolume: state.sfxVolume.value,
      musicVolume: state.musicVolume.value,
      voiceVolume: state.voiceVolume.value,
      ambientEnabled: state.ambientEnabled.value,
    };
    window.localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / privacy errors
  }
}

function syncSfxAdapter(state: AudioSettingsState): void {
  const audio = useGameAudio();
  if (!audio) {
    return;
  }
  audio.setSfxVolume(state.sfxVolume.value);
}

function syncMusicAdapter(state: AudioSettingsState): void {
  const audio = useGameAudio();
  if (!audio) {
    return;
  }
  audio.setMusicVolume(state.musicVolume.value);
  audio.setAmbientMuted(!state.ambientEnabled.value);
  audio.setMusicIntensity(state.currentIntensity);
  audio.setMusicDucked(state.currentDucked);
  if (state.ambientEnabled.value && !state.muted.value && state.currentAmbientWorld) {
    audio.startAmbient(state.currentAmbientWorld);
  } else if (!state.ambientEnabled.value) {
    audio.stopAmbient();
  }
}

function syncAudioAdapter(state: AudioSettingsState): void {
  const audio = useGameAudio();
  if (!audio) {
    return;
  }
  audio.setVolume(state.volume.value);
  audio.setMuted(state.muted.value);
  syncSfxAdapter(state);
  syncMusicAdapter(state);
}

/**
 * Shared reactive audio settings persisted in localStorage and synchronized
 * with the WebAudio engine (master mute/volume, biome ambient loops, companion TTS).
 * Scoped per runtime instance for Cloudflare Workers SSR isolation.
 */
export const useAudioSettings = () => {
  const state = getAudioState();

  function init(): void {
    if (state.initialized || typeof window === "undefined") {
      return;
    }
    state.initialized = true;
    try {
      const raw = window.localStorage.getItem(AUDIO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedAudioSettings>;
        if (typeof parsed.muted === "boolean") state.muted.value = parsed.muted;
        if (typeof parsed.volume === "number" && Number.isFinite(parsed.volume)) {
          state.volume.value = Math.max(0, Math.min(1, parsed.volume));
        }
        if (typeof parsed.sfxVolume === "number" && Number.isFinite(parsed.sfxVolume)) {
          state.sfxVolume.value = Math.max(0, Math.min(1, parsed.sfxVolume));
        }
        if (typeof parsed.musicVolume === "number" && Number.isFinite(parsed.musicVolume)) {
          state.musicVolume.value = Math.max(0, Math.min(1, parsed.musicVolume));
        }
        if (typeof parsed.voiceVolume === "number" && Number.isFinite(parsed.voiceVolume)) {
          state.voiceVolume.value = Math.max(0, Math.min(1, parsed.voiceVolume));
        }
        if (typeof parsed.ambientEnabled === "boolean") {
          state.ambientEnabled.value = parsed.ambientEnabled;
        }
      }
    } catch {
      // Keep defaults on malformed JSON
    }
    syncAudioAdapter(state);
  }

  function setMuted(next: boolean): void {
    if (typeof window === "undefined") {
      return;
    }
    init();
    state.muted.value = next;
    persistSettings(state);
    syncAudioAdapter(state);
  }

  function toggleMuted(): void {
    init();
    setMuted(!state.muted.value);
  }

  function setVolume(next: number): void {
    if (typeof window === "undefined") {
      return;
    }
    init();
    const clamped = Math.max(0, Math.min(1, next));
    state.volume.value = clamped;
    if (clamped > 0 && state.muted.value) {
      state.muted.value = false;
    }
    persistSettings(state);
    syncAudioAdapter(state);
  }

  function setAmbientEnabled(next: boolean): void {
    if (typeof window === "undefined") {
      return;
    }
    init();
    state.ambientEnabled.value = next;
    persistSettings(state);
    syncAudioAdapter(state);
  }

  function toggleAmbient(): void {
    init();
    setAmbientEnabled(!state.ambientEnabled.value);
  }

  function setBiomeAmbient(worldId: WorldId | null): void {
    if (typeof window === "undefined") {
      return;
    }
    state.currentAmbientWorld = worldId;
    const audio = useGameAudio();
    if (!audio) {
      return;
    }
    if (!worldId || !state.ambientEnabled.value || state.muted.value) {
      audio.stopAmbient();
      return;
    }
    audio.startAmbient(worldId);
    audio.setMusicIntensity(state.currentIntensity);
    audio.setMusicDucked(state.currentDucked);
  }

  function setMusicIntensity(intensity: number): void {
    if (typeof window === "undefined") {
      return;
    }
    state.currentIntensity = Math.max(0, Math.min(1, intensity));
    useGameAudio()?.setMusicIntensity(state.currentIntensity);
  }

  function setMusicDucked(ducked: boolean): void {
    if (typeof window === "undefined") {
      return;
    }
    state.currentDucked = ducked;
    useGameAudio()?.setMusicDucked(ducked);
  }

  function setSfxVolume(next: number): void {
    if (typeof window === "undefined") return;
    init();
    state.sfxVolume.value = Math.max(0, Math.min(1, next));
    persistSettings(state);
    syncSfxAdapter(state);
  }

  function setMusicVolume(next: number): void {
    if (typeof window === "undefined") return;
    init();
    state.musicVolume.value = Math.max(0, Math.min(1, next));
    persistSettings(state);
    syncMusicAdapter(state);
  }

  function setVoiceVolume(next: number): void {
    if (typeof window === "undefined") return;
    init();
    state.voiceVolume.value = Math.max(0, Math.min(1, next));
    persistSettings(state);
  }

  return {
    muted: readonly(state.muted),
    volume: readonly(state.volume),
    sfxVolume: readonly(state.sfxVolume),
    musicVolume: readonly(state.musicVolume),
    voiceVolume: readonly(state.voiceVolume),
    ambientEnabled: readonly(state.ambientEnabled),
    init,
    setMuted,
    toggleMuted,
    setVolume,
    setSfxVolume,
    setMusicVolume,
    setVoiceVolume,
    setAmbientEnabled,
    toggleAmbient,
    setBiomeAmbient,
    setMusicIntensity,
    setMusicDucked,
  };
};
