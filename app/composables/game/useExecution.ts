import type { AudioPort, SoundId } from "#shared/ports/audio.port";
import type { Ref } from "vue";
import type {
  InputValue,
  OracleSuiteResult,
  SimEvent,
  SimulationResult,
  SimulationState,
} from "#shared/engine/vm";
import type { Command, Level } from "~/types/game";
import { getCurrentScope, onScopeDispose, ref } from "vue";
import { normalizeInputForSpec } from "#shared/engine/phonetic";
import { evaluateScore } from "#shared/engine/scoring";
import { applyCommand, runOracleSuite, runProgram } from "#shared/engine/vm";
import { useSafeI18n } from "~/composables/useLocalize";
import { useVoiceOutput } from "~/composables/useVoiceOutput";
import { useGameStore } from "~/stores/game";
import { useProgressStore } from "~/stores/progress";

const TOAST_FALLBACKS: Record<string, string> = {
  "toasts.emptyProgramTitle": "Programme vide",
  "toasts.emptyProgramDesc": "Ajoute des blocs avant de lancer le programme !",
};

function safeUseToast() {
  if (typeof useToast === "function") {
    try {
      return useToast();
    } catch {
      // Fallback when called outside Nuxt UI context
    }
  }
  return {
    add: (_payload: Record<string, unknown>) => {},
  };
}

function safeGetAudio(): AudioPort | null {
  if (typeof tryUseNuxtApp === "function") {
    try {
      const nuxtApp = tryUseNuxtApp();
      if (nuxtApp && "$gameAudio" in nuxtApp && nuxtApp.$gameAudio) {
        return nuxtApp.$gameAudio as AudioPort;
      }
    } catch {
      // Fallback outside Nuxt context
    }
  }
  return null;
}

function eventToSoundId(ev: SimEvent): SoundId | null {
  switch (ev.type) {
    case "move":
      return "move";
    case "turn":
      return "turn";
    case "jump":
      return "jump";
    case "light":
      return ev.lit ? "light" : "light_off";
    case "switch":
      return "switch";
    case "teleport":
      return "teleport";
    case "crack":
      return "crack";
    case "shard":
      return "shard";
    case "if_branch":
      return ev.matched ? "if_true" : "if_false";
    case "var_update":
    case "input":
      return "crystal";
    case "whisper_unlock":
      return "whisper_unlock";
    case "win":
      return "win";
    case "fail":
      return "fail";
    default:
      return null;
  }
}

interface ExecutionRuntime {
  isExecuting: Ref<boolean>;
  activeRunId: number;
  lastSimResult: SimulationResult | null;
  hasFinalizedCurrentTrace: boolean;
}

const executionRuntimes = new WeakMap<ReturnType<typeof useGameStore>, ExecutionRuntime>();

function getExecutionRuntime(store: ReturnType<typeof useGameStore>): ExecutionRuntime {
  let runtime = executionRuntimes.get(store);
  if (!runtime) {
    runtime = {
      isExecuting: ref(false),
      activeRunId: 0,
      lastSimResult: null,
      hasFinalizedCurrentTrace: false,
    };
    executionRuntimes.set(store, runtime);
  }
  return runtime;
}

export function useExecution() {
  const store = useGameStore();
  const progressStore = useProgressStore();
  const toast = safeUseToast();
  const { locale, t } = useSafeI18n(TOAST_FALLBACKS);
  const voiceOutput = useVoiceOutput();

  const runtime = getExecutionRuntime(store);
  const { isExecuting } = runtime;

  if (getCurrentScope()) {
    onScopeDispose(() => {
      runtime.activeRunId += 1;
      isExecuting.value = false;
      voiceOutput.stop();
    });
  }

  const playFrameAudio = (events: readonly SimEvent[]) => {
    const audio = safeGetAudio();
    const lang: "fr" | "en" = locale.value.startsWith("en") ? "en" : "fr";
    for (const ev of events) {
      if (ev.type === "say") {
        void voiceOutput.speak(ev.value, lang);
        continue;
      }
      const sound = eventToSoundId(ev);
      if (sound && audio) {
        audio.play(sound);
      }
    }
  };

  const wait = (ms: number): Promise<void> => {
    return new Promise((resolve) => setTimeout(resolve, ms));
  };

  /**
   * Executes a single command directly against the shared VM
   */
  const executeCommand = async (command: Command): Promise<boolean> => {
    const level = store.currentLevel;
    if (!level) {
      return false;
    }

    store.setActiveAction(command);

    const currentSimState: SimulationState = {
      robot: { ...store.robot },
      litLampIds: [...store.litLampIds],
      interactiveState: { ...store.interactiveState },
      dynamicSensorWords: { ...store.dynamicSensorWords },
      vars: { ...store.vars },
      shardsCollected: store.shardsCollected,
      spokenLog: [],
      inputCursor: store.inputTape.length,
    };

    const result = applyCommand(level, currentSimState, command);
    store.robot = { ...result.state.robot };
    store.litLampIds = [...result.state.litLampIds];
    store.interactiveState = { ...result.state.interactiveState };
    store.dynamicSensorWords = { ...result.state.dynamicSensorWords };
    store.vars = { ...result.state.vars };
    store.shardsCollected = result.state.shardsCollected;
    playFrameAudio(result.events);

    if (store.executionSpeed > 0) {
      await wait(store.executionSpeed);
    }

    store.setActiveAction(null);
    return result.ok;
  };

  const prepareTrace = (level: Level): SimulationResult => {
    const simResult = runProgram(level, store.program, store.proc1, store.inputTape);
    runtime.lastSimResult = simResult;
    runtime.hasFinalizedCurrentTrace = false;
    store.setTrace(simResult.traceFrames, -1);
    return simResult;
  };

  const finalizeRun = (level: Level, simResult: SimulationResult) => {
    store.setCurrentCommandIndex(-1);
    store.setActiveBlockId(null);
    store.setActiveAction(null);
    store.setPaused(false);

    if (simResult.status === "WAITING_FOR_INPUT") {
      store.setPendingPrompt(simResult.prompt, simResult.promptFrameIndex, false);
      store.setStatus("WAITING_FOR_INPUT");
      return;
    }

    if (runtime.hasFinalizedCurrentTrace) {
      store.setStatus(store.lastRunResult?.status === "WIN" ? "WIN" : "FAIL");
      return;
    }

    let isWinOutcome = simResult.status === "WIN";
    let oracleSuite: OracleSuiteResult | undefined;
    let failReason = simResult.status === "FAIL" ? simResult.failReason : undefined;

    if (isWinOutcome && level.oracleCases && level.oracleCases.length > 0) {
      store.setOracleState({
        running: true,
        caseIndex: 0,
        total: level.oracleCases.length,
      });
      oracleSuite = runOracleSuite(level, store.program, store.proc1);
      store.setOracleState({
        running: false,
        caseIndex: oracleSuite.cases.length,
        total: level.oracleCases.length,
      });
      if (!oracleSuite.passed) {
        isWinOutcome = false;
        const failed = oracleSuite.failedCase?.result;
        failReason = failed?.status === "FAIL" ? failed.failReason : "INCOMPLETE_GOALS";
      }
    }

    runtime.hasFinalizedCurrentTrace = true;

    if (isWinOutcome && simResult.status === "WIN") {
      store.resetConsecutiveFails();

      const elapsedSec = Math.max(1, Math.round((Date.now() - store.levelLoadedAt) / 1000));
      const evaluation = evaluateScore(level, {
        blocks: store.programLength,
        steps: simResult.steps,
        timeSec: elapsedSec,
        optionalLampsLit: simResult.winMetrics.optionalLampsLit,
        optionalLampsTotal: simResult.winMetrics.optionalLampsTotal,
        oracleSuite,
      });

      store.setLastRunResult({
        status: "WIN",
        steps: simResult.steps,
        score: evaluation,
        elapsedSec,
      });
      store.setStatus("WIN");

      void progressStore
        .recordCompletion({
          levelId: level.id,
          worldId: level.worldId,
          stars: evaluation.stars,
          score: evaluation.totalScore,
          commands: store.programLength,
          steps: simResult.steps,
          timeSec: elapsedSec,
          runicSeals: evaluation.runicSeals,
          sealEarned: evaluation.earnedSeal,
        })
        .catch(() => {});

      void progressStore
        .trackEvent({
          type: "level_complete",
          levelId: level.id,
          worldId: level.worldId,
          stars: evaluation.stars,
          score: evaluation.totalScore,
        })
        .catch(() => {});
    } else {
      store.incrementConsecutiveFails();
      store.setLastRunResult({
        status: "FAIL",
        failReason,
        steps: simResult.steps,
      });
      store.setStatus("FAIL");

      void progressStore
        .trackEvent({
          type: "level_fail",
          levelId: level.id,
          worldId: level.worldId,
          reason: failReason,
        })
        .catch(() => {});
    }
  };

  const playFrom = async (startIndex: number, simResult: SimulationResult, level: Level) => {
    const runId = ++runtime.activeRunId;
    const epoch = store.runEpoch;
    isExecuting.value = true;
    store.setPaused(false);
    store.setStatus("RUNNING");

    for (let i = startIndex; i < simResult.traceFrames.length; i++) {
      if (runId !== runtime.activeRunId || epoch !== store.runEpoch) {
        return;
      }

      const frame = simResult.traceFrames[i];
      if (!frame) {
        continue;
      }

      store.applyTraceFrame(i);
      playFrameAudio(frame.events);

      if (store.executionSpeed > 0) {
        await wait(store.executionSpeed);
        if (runId !== runtime.activeRunId || epoch !== store.runEpoch) {
          return;
        }
      }

      store.setActiveAction(null);
    }

    if (runId !== runtime.activeRunId || epoch !== store.runEpoch) {
      return;
    }

    finalizeRun(level, simResult);

    if (runId === runtime.activeRunId && epoch === store.runEpoch) {
      isExecuting.value = false;
    }
  };

  /**
   * Submits a player input for the active Prompt Orb and resumes replay without re-animating earlier frames.
   */
  const submitInput = async (rawValue: InputValue): Promise<boolean> => {
    const level = store.currentLevel;
    const prompt = store.pendingPrompt;
    if (!level || !prompt) {
      return false;
    }

    const normalized = normalizeInputForSpec(rawValue, prompt.spec);
    if (normalized === null) {
      return false;
    }

    const resumeIndex = Math.max(0, store.promptFrameIndex);
    const wasStepMode = store.promptTriggeredByStep;

    store.setPendingPrompt(null, -1, false);
    store.appendInput(normalized);

    const simResult = prepareTrace(level);
    if (wasStepMode) {
      store.applyTraceFrame(resumeIndex);
      store.setPaused(true);
      store.setStatus("IDLE");
      if (resumeIndex >= simResult.traceFrames.length - 1) {
        finalizeRun(level, simResult);
      }
      return true;
    }

    await playFrom(resumeIndex, simResult, level);
    return true;
  };

  /**
   * Truncates the input tape at `tapeIndex` and re-prompts live at that step.
   */
  const editInputAt = (tapeIndex: number) => {
    const level = store.currentLevel;
    if (!level) {
      return;
    }
    const wasPaused = store.isPaused;
    if (isExecuting.value) {
      pause();
    }
    store.truncateInputTape(tapeIndex);
    const simResult = prepareTrace(level);
    if (simResult.traceFrames.length > 0) {
      store.applyTraceFrame(simResult.traceFrames.length - 1);
    }
    if (simResult.status === "WAITING_FOR_INPUT") {
      store.setPendingPrompt(simResult.prompt, simResult.promptFrameIndex, wasPaused);
      store.setStatus("WAITING_FOR_INPUT");
    } else {
      store.setPendingPrompt(null, -1, false);
      store.setPaused(true);
      store.setStatus("IDLE");
    }
  };

  const pause = () => {
    if (!isExecuting.value) {
      return;
    }
    runtime.activeRunId += 1;
    isExecuting.value = false;
    store.setPaused(true);
    store.setStatus("IDLE");
  };

  const execute = async () => {
    if (isExecuting.value || store.status === "WAITING_FOR_INPUT") {
      return;
    }

    const level = store.currentLevel;
    if (!level) {
      return;
    }

    if (store.program.length === 0) {
      toast.add({
        title: t("toasts.emptyProgramTitle"),
        description: t("toasts.emptyProgramDesc"),
        color: "warning",
        icon: "i-ph-warning-circle",
      });
      return;
    }

    if (
      store.isPaused &&
      store.traceFrames.length > 0 &&
      store.traceCursor < store.traceFrames.length - 1 &&
      runtime.lastSimResult
    ) {
      await playFrom(store.traceCursor + 1, runtime.lastSimResult, level);
      return;
    }

    if (
      store.status === "FAIL" ||
      store.status === "WIN" ||
      store.inputTape.length > 0 ||
      store.traceFrames.length > 0
    ) {
      store.reset();
    }

    store.resetPosition();

    void progressStore
      .trackEvent({
        type: "level_start",
        levelId: level.id,
        worldId: level.worldId,
      })
      .catch(() => {});

    const simResult = prepareTrace(level);
    await playFrom(0, simResult, level);
  };

  const stepForward = () => {
    if (isExecuting.value) {
      pause();
    }

    const level = store.currentLevel;
    if (!level || store.status === "WAITING_FOR_INPUT") {
      return;
    }

    if (store.traceFrames.length === 0) {
      if (store.program.length === 0) {
        toast.add({
          title: t("toasts.emptyProgramTitle"),
          description: t("toasts.emptyProgramDesc"),
          color: "warning",
          icon: "i-ph-warning-circle",
        });
        return;
      }
      store.resetPosition();
      prepareTrace(level);
      store.setPaused(true);
      store.setStatus("IDLE");
    }

    const nextIndex = store.traceCursor + 1;
    if (nextIndex < store.traceFrames.length) {
      store.applyTraceFrame(nextIndex);
      if (nextIndex === store.traceFrames.length - 1 && runtime.lastSimResult) {
        if (runtime.lastSimResult.status === "WAITING_FOR_INPUT") {
          store.setPendingPrompt(
            runtime.lastSimResult.prompt,
            runtime.lastSimResult.promptFrameIndex,
            true,
          );
          store.setStatus("WAITING_FOR_INPUT");
        } else {
          finalizeRun(level, runtime.lastSimResult);
        }
      }
    }
  };

  const stepBackward = () => {
    if (isExecuting.value) {
      pause();
    }

    if (store.traceFrames.length === 0) {
      return;
    }

    store.setPendingPrompt(null, -1, false);
    store.setPaused(true);
    store.setStatus("IDLE");
    const prevIndex = Math.max(-1, store.traceCursor - 1);
    store.applyTraceFrame(prevIndex);
  };

  const seekTrace = (index: number) => {
    if (isExecuting.value) {
      pause();
    }

    if (store.traceFrames.length === 0) {
      return;
    }

    const clamped = Math.max(-1, Math.min(index, store.traceFrames.length - 1));
    store.applyTraceFrame(clamped);

    const level = store.currentLevel;
    if (clamped === store.traceFrames.length - 1 && level && runtime.lastSimResult) {
      if (runtime.lastSimResult.status === "WAITING_FOR_INPUT") {
        store.setPendingPrompt(
          runtime.lastSimResult.prompt,
          runtime.lastSimResult.promptFrameIndex,
          true,
        );
        store.setStatus("WAITING_FOR_INPUT");
      } else {
        finalizeRun(level, runtime.lastSimResult);
      }
    } else {
      store.setPendingPrompt(null, -1, false);
      store.setPaused(true);
      store.setStatus("IDLE");
    }
  };

  const stop = () => {
    runtime.activeRunId += 1;
    isExecuting.value = false;
    runtime.lastSimResult = null;
    runtime.hasFinalizedCurrentTrace = false;
    voiceOutput.stop();
    store.reset();
  };

  return {
    execute,
    submitInput,
    editInputAt,
    pause,
    stop,
    stepForward,
    stepBackward,
    seekTrace,
    isExecuting,
    executeCommand,
  };
}
