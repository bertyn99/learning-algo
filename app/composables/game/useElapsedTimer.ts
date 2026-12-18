import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useGameStore } from "~/stores/game";

/**
 * Soft elapsed timer (mm:ss) for the active level, freezing on WIN.
 */
export function useElapsedTimer() {
  const store = useGameStore();
  const nowMs = ref(store.levelLoadedAt);
  let timerInterval: ReturnType<typeof setInterval> | null = null;

  const elapsedSeconds = computed<number>(() => {
    if (store.status === "WIN" && store.lastRunResult?.elapsedSec !== undefined) {
      return store.lastRunResult.elapsedSec;
    }
    return Math.max(0, Math.floor((nowMs.value - store.levelLoadedAt) / 1000));
  });

  const formattedElapsed = computed<string>(() => {
    const total = elapsedSeconds.value;
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  });

  watch(
    () => store.levelLoadedAt,
    () => {
      nowMs.value = Date.now();
    },
  );

  onMounted(() => {
    nowMs.value = Date.now();
    timerInterval = setInterval(() => {
      if (store.status !== "WIN") {
        nowMs.value = Date.now();
      }
    }, 1000);
  });

  onUnmounted(() => {
    if (timerInterval !== null) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  });

  return {
    elapsedSeconds,
    formattedElapsed,
  };
}
