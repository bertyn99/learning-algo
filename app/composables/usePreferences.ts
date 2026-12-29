import type { ShallowRef } from "vue";
import { readonly, shallowRef } from "vue";
import { getClientScopeKey } from "~/utils/appScope";

export type MotionPreference = "system" | "reduced" | "full";
export type TextScalePreference = "100" | "115";

const PREFS_STORAGE_KEY = "algorune_preferences_v1";

interface PersistedPreferences {
  motion: MotionPreference;
  highContrast: boolean;
  textScale: TextScalePreference;
}

interface PreferencesState {
  motion: ShallowRef<MotionPreference>;
  highContrast: ShallowRef<boolean>;
  textScale: ShallowRef<TextScalePreference>;
  initialized: boolean;
}

const statesByScope = new WeakMap<object, PreferencesState>();

function getPrefsState(): PreferencesState {
  const key = getClientScopeKey();
  let state = statesByScope.get(key);
  if (!state) {
    state = {
      motion: shallowRef<MotionPreference>("system"),
      highContrast: shallowRef(false),
      textScale: shallowRef<TextScalePreference>("100"),
      initialized: false,
    };
    statesByScope.set(key, state);
  }
  return state;
}

function applyDomPreferences(state: PreferencesState): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (state.motion.value === "system") {
    root.removeAttribute("data-motion");
  } else {
    root.setAttribute("data-motion", state.motion.value);
  }
  if (state.highContrast.value) {
    root.setAttribute("data-high-contrast", "true");
  } else {
    root.removeAttribute("data-high-contrast");
  }
  if (state.textScale.value === "115") {
    root.setAttribute("data-text-scale", "115");
  } else {
    root.removeAttribute("data-text-scale");
  }
}

function persistPreferences(state: PreferencesState): void {
  if (typeof window === "undefined") return;
  try {
    const payload: PersistedPreferences = {
      motion: state.motion.value,
      highContrast: state.highContrast.value,
      textScale: state.textScale.value,
    };
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / privacy errors
  }
}

/**
 * Player accessibility & display preferences persisted in localStorage and mirrored to `<html>`
 * data attributes so CSS rules and JS animations stay aligned.
 */
export function usePreferences() {
  const state = getPrefsState();

  function init(): void {
    if (state.initialized || typeof window === "undefined") return;
    state.initialized = true;
    try {
      const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedPreferences>;
        if (parsed.motion === "system" || parsed.motion === "reduced" || parsed.motion === "full") {
          state.motion.value = parsed.motion;
        }
        if (typeof parsed.highContrast === "boolean") {
          state.highContrast.value = parsed.highContrast;
        }
        if (parsed.textScale === "100" || parsed.textScale === "115") {
          state.textScale.value = parsed.textScale;
        }
      }
    } catch {
      // Keep defaults on malformed JSON
    }
    applyDomPreferences(state);
  }

  function setMotion(next: MotionPreference): void {
    if (typeof window === "undefined") return;
    init();
    state.motion.value = next;
    persistPreferences(state);
    applyDomPreferences(state);
  }

  function setHighContrast(next: boolean): void {
    if (typeof window === "undefined") return;
    init();
    state.highContrast.value = next;
    persistPreferences(state);
    applyDomPreferences(state);
  }

  function setTextScale(next: TextScalePreference): void {
    if (typeof window === "undefined") return;
    init();
    state.textScale.value = next;
    persistPreferences(state);
    applyDomPreferences(state);
  }

  function prefersReducedMotion(): boolean {
    if (state.motion.value === "reduced") return true;
    if (state.motion.value === "full") return false;
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return false;
    }
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  return {
    motion: readonly(state.motion),
    highContrast: readonly(state.highContrast),
    textScale: readonly(state.textScale),
    init,
    setMotion,
    setHighContrast,
    setTextScale,
    prefersReducedMotion,
  };
}
