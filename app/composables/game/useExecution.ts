import type { FailReason, SimulationState } from '#shared/engine/vm'
import type { Command, ProgramBlock } from '~/types/game'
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

export function useExecution() {
  const store = useGameStore()
  const progressStore = useProgressStore()
  const toast = safeUseToast()
  const { t } = useSafeI18n(TOAST_FALLBACKS)

  const isExecuting = ref(false)
  let activeRunId = 0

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

    // Auto-reset cleanly if re-running after a previous WIN or FAIL
    if (store.status === 'FAIL' || store.status === 'WIN') {
      store.reset()
    }

    const runId = ++activeRunId
    isExecuting.value = true
    store.setStatus('RUNNING')
    store.resetPosition()

    void progressStore.trackEvent({
      type: 'level_start',
      levelId: level.id,
      worldId: level.worldId,
    }).catch(() => {})

    const normalizedMain = normalizeBlocksForVm(store.program)
    const normalizedProc1 = normalizeBlocksForVm(store.proc1)
    const simResult = runProgram(level, normalizedMain, normalizedProc1)

    store.setTrace(simResult.traceFrames, -1)

    for (let i = 0; i < simResult.traceFrames.length; i++) {
      if (runId !== activeRunId) {
        return
      }

      const frame = simResult.traceFrames[i]
      if (!frame) {
        continue
      }

      const topIndex = frame.blockId
        ? store.program.findIndex(b => b.id === frame.blockId)
        : -1

      store.setCurrentCommandIndex(topIndex >= 0
        ? topIndex
        : -1)
      store.setActiveBlockId(frame.blockId)
      store.setActiveAction(frame.command ?? null)
      store.robot = { ...frame.robot }
      store.litGoals = frame.litGoals.map(g => ({ ...g }))
      store.interactiveState = { ...frame.interactiveState }
      store.setTrace(simResult.traceFrames, i)

      if (store.executionSpeed > 0) {
        await wait(store.executionSpeed)
        if (runId !== activeRunId) {
          return
        }
      }

      store.setActiveAction(null)
    }

    if (runId !== activeRunId) {
      return
    }

    store.setCurrentCommandIndex(-1)
    store.setActiveBlockId(null)
    store.setActiveAction(null)

    if (simResult.status === 'WIN' && store.isWin) {
      store.setStatus('WIN')

      const elapsedSec = Math.max(1, Math.round((Date.now() - store.levelLoadedAt) / 1000))
      const evaluation = evaluateScore(level, {
        blocks: store.programLength,
        steps: simResult.steps,
        timeSec: elapsedSec,
        usedBlocks: collectUsedBlockTypes(normalizedMain, normalizedProc1),
      })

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
      store.setStatus('FAIL')
      toast.add(getFailToastContent(simResult.failReason, t))

      void progressStore.trackEvent({
        type: 'level_fail',
        levelId: level.id,
        worldId: level.worldId,
        reason: simResult.failReason,
      }).catch(() => {})
    }

    if (runId === activeRunId) {
      isExecuting.value = false
    }
  }

  /**
   * Stops the current execution
   */
  const stop = () => {
    activeRunId += 1
    isExecuting.value = false
    store.reset()
  }

  return {
    execute,
    stop,
    isExecuting,
    executeCommand,
  }
}
