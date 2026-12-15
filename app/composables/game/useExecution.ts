import type { Ref } from 'vue'
import type { FailReason, SimulationResult, SimulationState } from '#shared/engine/vm'
import type { Command, Level, ProgramBlock } from '~/types/game'
import { ref } from 'vue'
import { collectUsedBlockTypes } from '#shared/engine/ast'
import { evaluateScore } from '#shared/engine/scoring'
import { applyCommand, runProgram } from '#shared/engine/vm'
import { useSafeI18n } from '~/composables/useLocalize'
import { useGameStore } from '~/stores/game'
import { useProgressStore } from '~/stores/progress'

const TOAST_FALLBACKS: Record<string, string> = {
  'toasts.emptyProgramTitle': 'Programme vide',
  'toasts.emptyProgramDesc': 'Ajoute des blocs avant de lancer le programme !',
  'toasts.winTitle': '🎉 Bravo !',
  'toasts.winDesc': 'Tu as réussi le niveau !',
  'toasts.failInvalidJumpTitle': 'Saut impossible !',
  'toasts.failInvalidJumpDesc': 'C\'est trop haut ou trop bas...',
  'toasts.failInvalidMoveTitle': 'Oups !',
  'toasts.failInvalidMoveDesc': 'Le robot ne peut pas aller par là...',
  'toasts.failStepLimitTitle': 'Limite d\'étapes atteinte',
  'toasts.failStepLimitDesc': 'Ton programme boucle trop longtemps.',
  'toasts.failRecursionLimitTitle': 'Récursion infinie',
  'toasts.failRecursionLimitDesc': 'La procédure P1 s\'appelle trop de fois.',
  'toasts.failIncompleteGoalsTitle': 'Pas tout à fait...',
  'toasts.failIncompleteGoalsDesc': 'Tu n\'as pas allumé toutes les lumières. Réessaie !',
}

function safeUseToast() {
  if (typeof useToast === 'function') {
    try {
      return useToast()
    }
    catch {
      // Fallback when called outside Nuxt UI context
    }
  }
  return {
    add: (_payload: Record<string, unknown>) => {},
  }
}

function normalizeBlocksForVm(blocks: readonly ProgramBlock[]): ProgramBlock[] {
  return blocks.map(block => ({
    ...block,
    type: (block.type as string) === 'IF_COLOR'
      ? 'IF_RUNE'
      : block.type,
    children: block.children
      ? normalizeBlocksForVm(block.children)
      : undefined,
  }))
}

function getFailToastContent(
  reason: FailReason | undefined,
  t: (key: string, params?: Record<string, unknown>) => string,
): {
  title: string
  description: string
  color: 'error' | 'warning'
  icon: string
} {
  switch (reason) {
    case 'INVALID_JUMP':
      return {
        title: t('toasts.failInvalidJumpTitle'),
        description: t('toasts.failInvalidJumpDesc'),
        color: 'error',
        icon: 'i-ph-warning',
      }
    case 'INVALID_MOVE':
      return {
        title: t('toasts.failInvalidMoveTitle'),
        description: t('toasts.failInvalidMoveDesc'),
        color: 'error',
        icon: 'i-ph-warning',
      }
    case 'STEP_LIMIT':
      return {
        title: t('toasts.failStepLimitTitle'),
        description: t('toasts.failStepLimitDesc'),
        color: 'error',
        icon: 'i-ph-warning-octagon',
      }
    case 'RECURSION_LIMIT':
      return {
        title: t('toasts.failRecursionLimitTitle'),
        description: t('toasts.failRecursionLimitDesc'),
        color: 'error',
        icon: 'i-ph-infinity',
      }
    case 'INCOMPLETE_GOALS':
    default:
      return {
        title: t('toasts.failIncompleteGoalsTitle'),
        description: t('toasts.failIncompleteGoalsDesc'),
        color: 'warning',
        icon: 'i-ph-lightbulb',
      }
  }
}

interface ExecutionRuntime {
  isExecuting: Ref<boolean>
  activeRunId: number
  lastSimResult: SimulationResult | null
  lastNormalizedMain: ProgramBlock[]
  lastNormalizedProc1: ProgramBlock[]
  hasFinalizedCurrentTrace: boolean
}

const executionRuntimes = new WeakMap<ReturnType<typeof useGameStore>, ExecutionRuntime>()

function getExecutionRuntime(store: ReturnType<typeof useGameStore>): ExecutionRuntime {
  let runtime = executionRuntimes.get(store)
  if (!runtime) {
    runtime = {
      isExecuting: ref(false),
      activeRunId: 0,
      lastSimResult: null,
      lastNormalizedMain: [],
      lastNormalizedProc1: [],
      hasFinalizedCurrentTrace: false,
    }
    executionRuntimes.set(store, runtime)
  }
  return runtime
}

export function useExecution() {
  const store = useGameStore()
  const progressStore = useProgressStore()
  const toast = safeUseToast()
  const { t } = useSafeI18n(TOAST_FALLBACKS)

  const runtime = getExecutionRuntime(store)
  const { isExecuting } = runtime

  /**
   * Helper to wait for a specific duration
   */
  const wait = (ms: number): Promise<void> => {
    return new Promise(resolve => setTimeout(resolve, ms))
  }

  /**
   * Executes a single command directly against the shared VM
   */
  const executeCommand = async (command: Command): Promise<boolean> => {
    const level = store.currentLevel
    if (!level) {
      return false
    }

    store.setActiveAction(command)

    const currentSimState: SimulationState = {
      robot: { ...store.robot },
      litGoals: store.litGoals.map(g => ({ ...g })),
      interactiveState: { ...store.interactiveState },
    }

    const result = applyCommand(level, currentSimState, command)
    store.robot = { ...result.state.robot }
    store.litGoals = result.state.litGoals.map(g => ({ ...g }))
    store.interactiveState = { ...result.state.interactiveState }

    if (!result.ok) {
      toast.add(getFailToastContent(result.reason, t))
    }

    if (store.executionSpeed > 0) {
      await wait(store.executionSpeed)
    }

    store.setActiveAction(null)
    return result.ok
  }

  const prepareTrace = (level: Level): SimulationResult => {
    runtime.lastNormalizedMain = normalizeBlocksForVm(store.program)
    runtime.lastNormalizedProc1 = normalizeBlocksForVm(store.proc1)
    const simResult = runProgram(level, runtime.lastNormalizedMain, runtime.lastNormalizedProc1)
    runtime.lastSimResult = simResult
    runtime.hasFinalizedCurrentTrace = false
    store.setTrace(simResult.traceFrames, -1)
    return simResult
  }

  const finalizeRun = (
    level: Level,
    simResult: SimulationResult,
    normalizedMain: ProgramBlock[],
    normalizedProc1: ProgramBlock[],
  ) => {
    store.setCurrentCommandIndex(-1)
    store.setActiveBlockId(null)
    store.setActiveAction(null)
    store.setPaused(false)

    const isWinOutcome = simResult.status === 'WIN' && store.isWin

    if (runtime.hasFinalizedCurrentTrace) {
      store.setStatus(isWinOutcome
        ? 'WIN'
        : 'FAIL')
      return
    }

    runtime.hasFinalizedCurrentTrace = true

    if (isWinOutcome) {
      store.resetConsecutiveFails()

      const elapsedSec = Math.max(1, Math.round((Date.now() - store.levelLoadedAt) / 1000))
      const evaluation = evaluateScore(level, {
        blocks: store.programLength,
        steps: simResult.steps,
        timeSec: elapsedSec,
        usedBlocks: collectUsedBlockTypes(normalizedMain, normalizedProc1),
      })

      store.setLastRunResult({
        status: 'WIN',
        steps: simResult.steps,
        score: evaluation,
        elapsedSec,
      })
      store.setStatus('WIN')

      void progressStore.recordCompletion({
        levelId: level.id,
        worldId: level.worldId,
        stars: evaluation.stars,
        score: evaluation.totalScore,
        commands: store.programLength,
        steps: simResult.steps,
        timeSec: elapsedSec,
        sealEarned: evaluation.earnedSeal,
      }).catch(() => {})

      void progressStore.trackEvent({
        type: 'level_complete',
        levelId: level.id,
        worldId: level.worldId,
        stars: evaluation.stars,
        score: evaluation.totalScore,
      }).catch(() => {})

      toast.add({
        title: t('toasts.winTitle'),
        description: t('toasts.winDesc'),
        color: 'success',
        icon: 'i-ph-trophy',
      })
    }
    else {
      store.incrementConsecutiveFails()
      store.setLastRunResult({
        status: 'FAIL',
        failReason: simResult.failReason,
        steps: simResult.steps,
      })
      store.setStatus('FAIL')
      toast.add(getFailToastContent(simResult.failReason, t))

      void progressStore.trackEvent({
        type: 'level_fail',
        levelId: level.id,
        worldId: level.worldId,
        reason: simResult.failReason,
      }).catch(() => {})
    }
  }

  const playFrom = async (
    startIndex: number,
    simResult: SimulationResult,
    level: Level,
    normalizedMain: ProgramBlock[],
    normalizedProc1: ProgramBlock[],
  ) => {
    const runId = ++runtime.activeRunId
    isExecuting.value = true
    store.setPaused(false)
    store.setStatus('RUNNING')

    for (let i = startIndex; i < simResult.traceFrames.length; i++) {
      if (runId !== runtime.activeRunId) {
        return
      }

      const frame = simResult.traceFrames[i]
      if (!frame) {
        continue
      }

      store.applyTraceFrame(i)

      if (store.executionSpeed > 0) {
        await wait(store.executionSpeed)
        if (runId !== runtime.activeRunId) {
          return
        }
      }

      store.setActiveAction(null)
    }

    if (runId !== runtime.activeRunId) {
      return
    }

    finalizeRun(level, simResult, normalizedMain, normalizedProc1)

    if (runId === runtime.activeRunId) {
      isExecuting.value = false
    }
  }

  /**
   * Pauses the current execution, keeping trace state for resume or stepping
   */
  const pause = () => {
    if (!isExecuting.value) {
      return
    }
    runtime.activeRunId += 1
    isExecuting.value = false
    store.setPaused(true)
    store.setStatus('IDLE')
  }

  /**
   * Runs the program sequence via deterministic VM simulation and animates the trace
   */
  const execute = async () => {
    if (isExecuting.value) {
      return
    }

    const level = store.currentLevel
    if (!level) {
      return
    }

    if (store.program.length === 0) {
      toast.add({
        title: t('toasts.emptyProgramTitle'),
        description: t('toasts.emptyProgramDesc'),
        color: 'warning',
        icon: 'i-ph-warning-circle',
      })
      return
    }

    if (
      store.isPaused
      && store.traceFrames.length > 0
      && store.traceCursor < store.traceFrames.length - 1
      && runtime.lastSimResult
    ) {
      await playFrom(
        store.traceCursor + 1,
        runtime.lastSimResult,
        level,
        runtime.lastNormalizedMain,
        runtime.lastNormalizedProc1,
      )
      return
    }

    // Auto-reset cleanly if re-running after a previous WIN or FAIL
    if (store.status === 'FAIL' || store.status === 'WIN') {
      store.reset()
    }

    store.resetPosition()

    void progressStore.trackEvent({
      type: 'level_start',
      levelId: level.id,
      worldId: level.worldId,
    }).catch(() => {})

    const simResult = prepareTrace(level)
    await playFrom(0, simResult, level, runtime.lastNormalizedMain, runtime.lastNormalizedProc1)
  }

  /**
   * Steps forward one trace frame
   */
  const stepForward = () => {
    if (isExecuting.value) {
      pause()
    }

    const level = store.currentLevel
    if (!level) {
      return
    }

    if (store.traceFrames.length === 0) {
      if (store.program.length === 0) {
        toast.add({
          title: t('toasts.emptyProgramTitle'),
          description: t('toasts.emptyProgramDesc'),
          color: 'warning',
          icon: 'i-ph-warning-circle',
        })
        return
      }
      store.resetPosition()
      prepareTrace(level)
      store.setPaused(true)
      store.setStatus('IDLE')
    }

    const nextIndex = store.traceCursor + 1
    if (nextIndex < store.traceFrames.length) {
      store.applyTraceFrame(nextIndex)
      if (nextIndex === store.traceFrames.length - 1 && runtime.lastSimResult) {
        finalizeRun(level, runtime.lastSimResult, runtime.lastNormalizedMain, runtime.lastNormalizedProc1)
      }
    }
  }

  /**
   * Steps backward one trace frame
   */
  const stepBackward = () => {
    if (isExecuting.value) {
      pause()
    }

    if (store.traceFrames.length === 0) {
      return
    }

    store.setPaused(true)
    const prevIndex = Math.max(-1, store.traceCursor - 1)
    store.applyTraceFrame(prevIndex)
  }

  /**
   * Seeks directly to a specific trace frame index
   */
  const seekTrace = (index: number) => {
    if (isExecuting.value) {
      pause()
    }

    if (store.traceFrames.length === 0) {
      return
    }

    const clamped = Math.max(-1, Math.min(index, store.traceFrames.length - 1))
    store.applyTraceFrame(clamped)

    const level = store.currentLevel
    if (clamped === store.traceFrames.length - 1 && level && runtime.lastSimResult) {
      finalizeRun(level, runtime.lastSimResult, runtime.lastNormalizedMain, runtime.lastNormalizedProc1)
    }
    else {
      store.setPaused(true)
    }
  }

  /**
   * Stops the current execution
   */
  const stop = () => {
    runtime.activeRunId += 1
    isExecuting.value = false
    runtime.lastSimResult = null
    runtime.hasFinalizedCurrentTrace = false
    store.reset()
  }

  return {
    execute,
    pause,
    stop,
    stepForward,
    stepBackward,
    seekTrace,
    isExecuting,
    executeCommand,
  }
}
