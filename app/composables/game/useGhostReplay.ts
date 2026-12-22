import type { TraceFrame } from "#shared/engine/vm";
import type { AudioPort } from "#shared/ports/audio.port";
import type { Level, ProgramBlock, Robot } from "#shared/schemas/level.zod";
import { useTimeoutFn } from "@vueuse/core";
import { applyOracleCaseToLevel, runProgram } from "#shared/engine/vm";
import { computed, onBeforeUnmount, shallowRef } from "vue";

export interface ProbeObservation {
  id: number;
  echoLabel: string;
  status: string;
  steps: number;
  varA: number;
  varE: string;
  words: string[];
  revealedCount: number;
}

/**
 * Isolated Ghost Replay and free Probe runner for Reverse / Black-Box modes.
 * Never mutates `useGameStore()`'s main robot, traceFrames, consecutiveFails, or progress.
 */
export function useGhostReplay() {
  const nuxtApp = tryUseNuxtApp();
  const audio: AudioPort | null =
    nuxtApp && "$audio" in nuxtApp ? (nuxtApp.$audio as AudioPort) : null;

  const ghostRobot = shallowRef<Robot | null>(null);
  const ghostLitLampIds = shallowRef<string[]>([]);
  const ghostActiveEchoId = shallowRef<string | null>(null);
  const isGhostPlaying = shallowRef(false);
  const isPreviewActive = shallowRef(false);
  const probeObservations = shallowRef<ProbeObservation[]>([]);

  const traceCache = new Map<string, TraceFrame[]>();
  const MAX_TRACE_CACHE = 12;
  let probeSeq = 0;
  let replayEpoch = 0;
  let pendingFrames: TraceFrame[] = [];
  let pendingIdx = 0;
  let pendingStepMs = 200;

  const stepTimer = useTimeoutFn(
    () => {
      advanceGhostFrame();
    },
    pendingStepMs,
    { immediate: false },
  );

  const lingerTimer = useTimeoutFn(
    () => {
      if (!isGhostPlaying.value && !isPreviewActive.value) {
        ghostRobot.value = null;
        ghostLitLampIds.value = [];
        ghostActiveEchoId.value = null;
      }
    },
    700,
    { immediate: false },
  );

  function stopGhost(): void {
    replayEpoch += 1;
    stepTimer.stop();
    lingerTimer.stop();
    pendingFrames = [];
    pendingIdx = 0;
    ghostRobot.value = null;
    ghostLitLampIds.value = [];
    ghostActiveEchoId.value = null;
    isGhostPlaying.value = false;
    isPreviewActive.value = false;
  }

  function clearObservations(): void {
    probeObservations.value = [];
    probeSeq = 0;
    traceCache.clear();
  }

  function resolveEchoLevel(level: Level, echoCaseId?: string): Level {
    if (!echoCaseId) return level;
    const oc = level.oracleCases?.find((c) => c.id === echoCaseId);
    return oc ? applyOracleCaseToLevel(level, oc) : level;
  }

  function getCachedSampleFrames(level: Level, echoCaseId?: string): TraceFrame[] {
    const sample = level.sampleSolutions[0];
    if (!sample) return [];
    const cacheKey = `${level.code}:${echoCaseId ?? "base"}`;
    const cached = traceCache.get(cacheKey);
    if (cached) return cached;
    const echoLevel = resolveEchoLevel(level, echoCaseId);
    const sim = runProgram(
      echoLevel,
      sample.program.main,
      sample.program.proc1 ?? [],
      sample.inputTape ?? [],
    );
    if (traceCache.size >= MAX_TRACE_CACHE) {
      const oldestKey = traceCache.keys().next().value;
      if (oldestKey) traceCache.delete(oldestKey);
    }
    traceCache.set(cacheKey, sim.traceFrames);
    return sim.traceFrames;
  }

  function advanceGhostFrame(): void {
    const epoch = replayEpoch;
    const frame = pendingFrames[pendingIdx];
    if (!frame) {
      isGhostPlaying.value = false;
      lingerTimer.start();
      return;
    }
    ghostRobot.value = { ...frame.robot };
    ghostLitLampIds.value = [...frame.litLampIds];
    audio?.play("ghost_step");
    pendingIdx += 1;
    if (epoch === replayEpoch) {
      stepTimer.start();
    }
  }

  /**
   * Replays the first reference sample solution for the selected Echo using a
   * read-only Ghost Sprite Bot overlay (never exposes the program blocks).
   */
  function startGhostReplay(level: Level, echoCaseId?: string, stepMs = 200): void {
    stopGhost();
    const frames = getCachedSampleFrames(level, echoCaseId);
    if (frames.length === 0) return;

    pendingFrames = frames;
    pendingIdx = 0;
    pendingStepMs = stepMs;
    ghostActiveEchoId.value = echoCaseId ?? null;
    isGhostPlaying.value = true;
    isPreviewActive.value = false;
    advanceGhostFrame();
  }

  /**
   * Displays the static end-state (lit beacons / final position) for the selected Echo.
   */
  function toggleTargetPreview(level: Level, echoCaseId?: string): void {
    if (isPreviewActive.value && ghostActiveEchoId.value === (echoCaseId ?? null)) {
      stopGhost();
      return;
    }
    stopGhost();
    const frames = getCachedSampleFrames(level, echoCaseId);
    const last = frames[frames.length - 1];
    if (!last) return;

    ghostRobot.value = { ...last.robot };
    ghostLitLampIds.value = [...last.litLampIds];
    ghostActiveEchoId.value = echoCaseId ?? null;
    isPreviewActive.value = true;
  }

  /**
   * Executes the player's current program as a FREE non-punitive Probe on one Echo.
   * Appends a compact observation entry and returns newly revealed tile keys
   * without altering DDA or streaks.
   */
  function runFreeProbe(options: {
    level: Level;
    main: readonly ProgramBlock[];
    proc1: readonly ProgramBlock[];
    echoCaseId?: string;
    echoLabel: string;
  }): {
    status: string;
    steps: number;
    varA: number;
    varE: string;
    dynamicWords: Record<string, string>;
    revealedKeys: string[];
  } {
    const { level, main, proc1, echoCaseId, echoLabel } = options;
    stopGhost();
    const echoLevel = resolveEchoLevel(level, echoCaseId);
    const sim = runProgram(echoLevel, [...main], [...proc1], []);
    const revealedSet = new Set<string>();

    for (const frame of sim.traceFrames) {
      const r = frame.robot;
      revealedSet.add(`${r.x},${r.y},${r.floor}`);
      const standing = echoLevel.layout.find(
        (t) => t.x === r.x && t.y === r.y && t.floor === r.floor,
      );
      if (standing?.id) {
        revealedSet.add(standing.id);
      }
      if (standing?.targetId) {
        revealedSet.add(standing.targetId);
      }
      // Reveal adjacent tile faced by the robot (for threshold_gate / whisper_gate probes)
      const dx = r.dir === "E" ? 1 : r.dir === "W" ? -1 : 0;
      const dy = r.dir === "S" ? 1 : r.dir === "N" ? -1 : 0;
      const facing = echoLevel.layout.find(
        (t) => t.x === r.x + dx && t.y === r.y + dy && t.floor === r.floor,
      );
      if (
        facing &&
        (facing.type === "threshold_gate" ||
          facing.type === "whisper_gate" ||
          facing.type === "door")
      ) {
        revealedSet.add(`${facing.x},${facing.y},${facing.floor}`);
        if (facing.id) {
          revealedSet.add(facing.id);
        }
      }
    }

    const revealedKeys = [...revealedSet];
    audio?.play(
      Object.keys(sim.finalState.dynamicSensorWords).length > 0 ? "probe_reveal" : "probe_ping",
    );

    probeSeq += 1;
    probeObservations.value = [
      ...probeObservations.value,
      {
        id: probeSeq,
        echoLabel,
        status: sim.status,
        steps: sim.steps,
        varA: sim.finalState.vars.A,
        varE: sim.finalState.vars.E,
        words: Object.values(sim.finalState.dynamicSensorWords),
        revealedCount: revealedKeys.length,
      },
    ];

    return {
      status: sim.status,
      steps: sim.steps,
      varA: sim.finalState.vars.A,
      varE: sim.finalState.vars.E,
      dynamicWords: { ...sim.finalState.dynamicSensorWords },
      revealedKeys,
    };
  }

  onBeforeUnmount(() => {
    stopGhost();
  });

  return {
    ghostRobot: computed(() => ghostRobot.value),
    ghostLitLampIds: computed(() => ghostLitLampIds.value),
    ghostActiveEchoId: computed(() => ghostActiveEchoId.value),
    isGhostPlaying: computed(() => isGhostPlaying.value),
    isPreviewActive: computed(() => isPreviewActive.value),
    probeObservations: computed(() => probeObservations.value),
    startGhostReplay,
    toggleTargetPreview,
    stopGhost,
    clearObservations,
    runFreeProbe,
  };
}
