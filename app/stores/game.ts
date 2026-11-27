import type {
  BlockType,
  Command,
  Direction,
  GameStatus,
  Level,
  Position,
  ProgramBlock,
  Robot,
  TraceFrame,
} from '~/types/game'
import { defineStore } from 'pinia'
import { countProgramBlocks, createProgramBlock, removeBlockById } from '#shared/engine/ast'
import { initInteractiveState as computeInitialInteractiveState } from '#shared/engine/tiles'
import { LevelSchema, LevelsSchema } from '#shared/schemas/level.zod'
import levelsData from '~/data/levels.json'

const VALIDATED_LEVELS = LevelsSchema.parse(levelsData)

function cloneLevels(levels: readonly Level[]): Level[] {
  return JSON.parse(JSON.stringify(levels)) as Level[]
}

export const useGameStore = defineStore('game', {
  state: () => ({
    // Deep clone validated levels to avoid cross-test contamination and ensure fresh state
    levels: cloneLevels(VALIDATED_LEVELS),
    currentLevelId: 1,
    robot: {
      x: 0,
      y: 0,
      dir: 'N' as const,
    } as Robot,
    program: [] as ProgramBlock[],
    proc1: [] as ProgramBlock[],
    status: 'IDLE' as GameStatus,
    litGoals: [] as Position[],
    executionSpeed: 500,
    currentCommandIndex: -1,
    activeAction: null as Command | null,
    activeBlockId: null as string | null,
    interactiveState: {} as Record<string, boolean>,
    traceFrames: [] as TraceFrame[],
    traceCursor: -1,
    levelLoadedAt: Date.now(),
  }),

  getters: {
    currentLevel(state): Level | undefined {
      return state.levels.find(l => l.id === state.currentLevelId)
    },

    isWin(state): boolean {
      const level = this.currentLevel
      if (!level) {
        return false
      }

      // Vérifie que tous les objectifs ont été allumés
      return level.goals.every(goal =>
        state.litGoals.some(lit => lit.x === goal.x && lit.y === goal.y),
      )
    },

    canExecute(state): boolean {
      return state.status !== 'RUNNING' && state.program.length > 0
    },

    programLength(state): number {
      return countProgramBlocks(state.program, state.proc1)
    },

    campaignLevels(state): Level[] {
      return state.levels
        .filter(l => l.id < 90)
        .sort((a, b) => a.id - b.id)
    },

    hasNextLevel(state): boolean {
      const campaign = state.levels
        .filter(l => l.id < 90)
        .sort((a, b) => a.id - b.id)
      const currentIndex = campaign.findIndex(l => l.id === state.currentLevelId)
      return currentIndex !== -1 && currentIndex < campaign.length - 1
    },
  },

  actions: {
    loadLevel(levelId: number) {
      const level = this.levels.find(l => l.id === levelId)
      if (!level) {
        return
      }

      this.currentLevelId = levelId
      this.robot = { ...level.start }
      this.program = level.starterProgram
        ? (JSON.parse(JSON.stringify(level.starterProgram)) as ProgramBlock[])
        : []
      this.proc1 = level.starterProc1
        ? (JSON.parse(JSON.stringify(level.starterProc1)) as ProgramBlock[])
        : []
      this.status = 'IDLE'
      this.litGoals = []
      this.currentCommandIndex = -1
      this.activeAction = null
      this.activeBlockId = null
      this.traceFrames = []
      this.traceCursor = -1
      this.levelLoadedAt = Date.now()
      this.initInteractiveState()
    },

    loadCustomLevel(customLevel: Level) {
      const normalized = LevelSchema.parse(customLevel)
      const cloned = JSON.parse(JSON.stringify(normalized)) as Level
      const existingIndex = this.levels.findIndex(l => l.id === cloned.id)
      if (existingIndex !== -1) {
        this.levels[existingIndex] = cloned
      }
      else {
        this.levels.push(cloned)
      }
      this.loadLevel(cloned.id)
    },

    nextLevel() {
      const campaign = this.campaignLevels
      const currentIndex = campaign.findIndex(l => l.id === this.currentLevelId)
      if (currentIndex !== -1 && currentIndex < campaign.length - 1) {
        const next = campaign[currentIndex + 1]
        if (next) {
          this.loadLevel(next.id)
        }
      }
    },

    initInteractiveState() {
      const level = this.currentLevel
      if (!level) {
        return
      }

      this.interactiveState = computeInitialInteractiveState(level)
    },

    setInteractiveState(id: string, state: boolean) {
      this.interactiveState[id] = state
    },

    setProgram(blocks: ProgramBlock[]) {
      this.program = [...blocks]
    },

    setProc1(blocks: ProgramBlock[]) {
      this.proc1 = [...blocks]
    },

    addCommand(command: Command | BlockType | 'IF_COLOR', target: 'main' | 'proc1' = 'main') {
      const level = this.currentLevel
      if (!level) {
        return
      }

      if (this.programLength >= level.maxCommands) {
        return
      }

      const normalized: Command | BlockType = command === 'IF_COLOR'
        ? 'IF_RUNE'
        : command
      if (normalized === 'COMMAND') {
        return
      }

      const block = createProgramBlock(normalized)

      if (target === 'proc1') {
        this.proc1.push(block)
      }
      else {
        this.program.push(block)
      }
    },

    removeCommand(id: string) {
      this.program = removeBlockById(this.program, id)
      this.proc1 = removeBlockById(this.proc1, id)
    },

    clearProgram() {
      this.program = []
      this.proc1 = []
    },

    setStatus(status: GameStatus) {
      this.status = status
    },

    setCurrentCommandIndex(index: number) {
      this.currentCommandIndex = index
    },

    setActiveAction(action: Command | null) {
      this.activeAction = action
    },

    setActiveBlockId(id: string | null) {
      this.activeBlockId = id
    },

    setTrace(frames: TraceFrame[], cursor = -1) {
      this.traceFrames = frames
      this.traceCursor = cursor
    },

    moveRobot(x: number, y: number) {
      this.robot.x = x
      this.robot.y = y
    },

    turnRobot(direction: Direction) {
      this.robot.dir = direction
    },

    lightCell() {
      const { x, y } = this.robot
      const level = this.currentLevel
      if (!level) {
        return
      }

      // Vérifie si c'est un objectif
      const isGoal = level.goals.some(goal => goal.x === x && goal.y === y)

      if (isGoal) {
        // Ajoute à litGoals si pas déjà allumé
        const alreadyLit = this.litGoals.some(lit => lit.x === x && lit.y === y)
        if (!alreadyLit) {
          this.litGoals.push({ x, y })
        }
      }
    },

    reset() {
      const level = this.currentLevel
      if (!level) {
        return
      }

      this.robot = { ...level.start }
      this.status = 'IDLE'
      this.litGoals = []
      this.currentCommandIndex = -1
      this.activeAction = null
      this.activeBlockId = null
      this.traceFrames = []
      this.traceCursor = -1
      this.initInteractiveState()
    },

    resetPosition() {
      const level = this.currentLevel
      if (!level) {
        return
      }

      this.robot = { ...level.start }
      this.litGoals = []
      this.currentCommandIndex = -1
      this.activeAction = null
      this.activeBlockId = null
      this.initInteractiveState()
    },

    setSpeed(speed: number) {
      this.executionSpeed = speed
    },
  },
})
