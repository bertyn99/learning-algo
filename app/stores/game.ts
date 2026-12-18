import type { ScoreEvaluation } from "#shared/engine/scoring";
import type { FailReason } from "#shared/engine/vm";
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
} from "~/types/game";
import { defineStore, getActivePinia } from "pinia";
import {
  countProgramBlocks,
  createProgramBlock,
  insertBlockIntoContainer,
  removeBlockById,
  updateBlockById,
} from "#shared/engine/ast";
import { ProgramHistory } from "#shared/engine/history";
import { initInteractiveState as computeInitialInteractiveState } from "#shared/engine/tiles";
import { LevelSchema, LevelsSchema } from "#shared/schemas/level.zod";
import levelsData from "~/data/levels.json";

export interface InsertTarget {
  root: "main" | "proc1";
  containerId?: string | null;
}

export interface LastRunResult {
  status: "WIN" | "FAIL";
  failReason?: FailReason;
  steps: number;
  score?: ScoreEvaluation;
  elapsedSec?: number;
}

const VALIDATED_LEVELS = LevelsSchema.parse(levelsData);

const historyManagers = new WeakMap<object, ProgramHistory>();
const fallbackHistoryKey = {};

function getHistoryManager(): ProgramHistory {
  const key = getActivePinia() ?? fallbackHistoryKey;
  let manager = historyManagers.get(key);
  if (!manager) {
    manager = new ProgramHistory();
    historyManagers.set(key, manager);
  }
  return manager;
}

function cloneLevels(levels: readonly Level[]): Level[] {
  return JSON.parse(JSON.stringify(levels)) as Level[];
}

export const useGameStore = defineStore("game", {
  state: () => ({
    // Deep clone validated levels to avoid cross-test contamination and ensure fresh state
    levels: cloneLevels(VALIDATED_LEVELS),
    currentLevelId: 1,
    robot: {
      x: 0,
      y: 0,
      dir: "N" as const,
    } as Robot,
    program: [] as ProgramBlock[],
    proc1: [] as ProgramBlock[],
    status: "IDLE" as GameStatus,
    litGoals: [] as Position[],
    executionSpeed: 450,
    currentCommandIndex: -1,
    activeAction: null as Command | null,
    activeBlockId: null as string | null,
    interactiveState: {} as Record<string, boolean>,
    traceFrames: [] as TraceFrame[],
    traceCursor: -1,
    isPaused: false,
    lastRunResult: null as LastRunResult | null,
    consecutiveFails: 0,
    levelLoadedAt: Date.now(),
    historyVersion: 0,
  }),

  getters: {
    currentLevel(state): Level | undefined {
      return state.levels.find((l) => l.id === state.currentLevelId);
    },

    isWin(state): boolean {
      const level = this.currentLevel;
      if (!level) {
        return false;
      }

      // Vérifie que tous les objectifs ont été allumés
      return level.goals.every((goal) =>
        state.litGoals.some((lit) => lit.x === goal.x && lit.y === goal.y),
      );
    },

    canExecute(state): boolean {
      return state.status !== "RUNNING" && state.program.length > 0;
    },

    programLength(state): number {
      return countProgramBlocks(state.program, state.proc1);
    },

    canUndo(state): boolean {
      return state.historyVersion >= 0 && getHistoryManager().canUndo;
    },

    canRedo(state): boolean {
      return state.historyVersion >= 0 && getHistoryManager().canRedo;
    },

    campaignLevels(state): Level[] {
      return state.levels.filter((l) => l.id < 90).sort((a, b) => a.id - b.id);
    },

    hasNextLevel(state): boolean {
      const campaign = state.levels.filter((l) => l.id < 90).sort((a, b) => a.id - b.id);
      const currentIndex = campaign.findIndex((l) => l.id === state.currentLevelId);
      return currentIndex !== -1 && currentIndex < campaign.length - 1;
    },
  },

  actions: {
    loadLevel(levelId: number) {
      const level = this.levels.find((l) => l.id === levelId);
      if (!level) {
        return;
      }

      this.currentLevelId = levelId;
      this.robot = { ...level.start };
      this.program = level.starterProgram
        ? (JSON.parse(JSON.stringify(level.starterProgram)) as ProgramBlock[])
        : [];
      this.proc1 = level.starterProc1
        ? (JSON.parse(JSON.stringify(level.starterProc1)) as ProgramBlock[])
        : [];
      this.status = "IDLE";
      this.litGoals = [];
      this.currentCommandIndex = -1;
      this.activeAction = null;
      this.activeBlockId = null;
      this.traceFrames = [];
      this.traceCursor = -1;
      this.isPaused = false;
      this.lastRunResult = null;
      this.consecutiveFails = 0;
      this.levelLoadedAt = Date.now();
      this.initInteractiveState();
      this.resetHistory();
    },

    loadCustomLevel(customLevel: Level) {
      const normalized = LevelSchema.parse(customLevel);
      const cloned = JSON.parse(JSON.stringify(normalized)) as Level;
      const existingIndex = this.levels.findIndex((l) => l.id === cloned.id);
      if (existingIndex !== -1) {
        this.levels[existingIndex] = cloned;
      } else {
        this.levels.push(cloned);
      }
      this.loadLevel(cloned.id);
    },

    nextLevel() {
      const campaign = this.campaignLevels;
      const currentIndex = campaign.findIndex((l) => l.id === this.currentLevelId);
      if (currentIndex !== -1 && currentIndex < campaign.length - 1) {
        const next = campaign[currentIndex + 1];
        if (next) {
          this.loadLevel(next.id);
        }
      }
    },

    initInteractiveState() {
      const level = this.currentLevel;
      if (!level) {
        return;
      }

      this.interactiveState = computeInitialInteractiveState(level);
    },

    setInteractiveState(id: string, state: boolean) {
      this.interactiveState[id] = state;
    },

    recordHistory() {
      const pushed = getHistoryManager().push({
        program: this.program,
        proc1: this.proc1,
      });
      if (pushed) {
        this.historyVersion += 1;
      }
    },

    resetHistory() {
      getHistoryManager().reset({
        program: this.program,
        proc1: this.proc1,
      });
      this.historyVersion += 1;
    },

    undo(): boolean {
      const restored = getHistoryManager().undo();
      if (!restored) {
        return false;
      }
      this.program = restored.program;
      this.proc1 = restored.proc1;
      this.historyVersion += 1;
      this.clearTraceState();
      return true;
    },

    redo(): boolean {
      const restored = getHistoryManager().redo();
      if (!restored) {
        return false;
      }
      this.program = restored.program;
      this.proc1 = restored.proc1;
      this.historyVersion += 1;
      this.clearTraceState();
      return true;
    },

    revertLastHistoryEntry(): boolean {
      const restored = getHistoryManager().discardCurrent();
      if (!restored) {
        return false;
      }
      this.program = restored.program;
      this.proc1 = restored.proc1;
      this.historyVersion += 1;
      this.clearTraceState();
      return true;
    },

    setProgram(blocks: ProgramBlock[]) {
      this.program = [...blocks];
      this.recordHistory();
      this.clearTraceState();
    },

    setProc1(blocks: ProgramBlock[]) {
      this.proc1 = [...blocks];
      this.recordHistory();
      this.clearTraceState();
    },

    addCommand(command: Command | BlockType | "IF_COLOR", target: "main" | "proc1" = "main") {
      const level = this.currentLevel;
      if (!level) {
        return;
      }

      if (this.programLength >= level.maxCommands) {
        return;
      }

      const normalized: Command | BlockType = command === "IF_COLOR" ? "IF_RUNE" : command;
      if (normalized === "COMMAND") {
        return;
      }

      const block = createProgramBlock(normalized);

      if (target === "proc1") {
        this.proc1.push(block);
      } else {
        this.program.push(block);
      }

      this.recordHistory();
      this.clearTraceState();
    },

    insertBlock(
      entry: Command | BlockType | "IF_COLOR",
      target: InsertTarget = { root: "main" },
    ): boolean {
      const level = this.currentLevel;
      if (!level) {
        return false;
      }

      if (this.programLength >= level.maxCommands || entry === "COMMAND") {
        return false;
      }

      const block = createProgramBlock(entry);

      if (target.containerId) {
        if (target.root === "proc1") {
          const result = insertBlockIntoContainer(this.proc1, target.containerId, block);
          this.proc1 = result.inserted ? result.blocks : [...this.proc1, block];
        } else {
          const result = insertBlockIntoContainer(this.program, target.containerId, block);
          this.program = result.inserted ? result.blocks : [...this.program, block];
        }
      } else if (target.root === "proc1") {
        this.proc1.push(block);
      } else {
        this.program.push(block);
      }

      this.recordHistory();
      this.clearTraceState();
      return true;
    },

    updateBlock(id: string, updated: ProgramBlock) {
      this.program = updateBlockById(this.program, id, () => updated);
      this.proc1 = updateBlockById(this.proc1, id, () => updated);
      this.recordHistory();
      this.clearTraceState();
    },

    removeCommand(id: string) {
      this.program = removeBlockById(this.program, id);
      this.proc1 = removeBlockById(this.proc1, id);
      this.recordHistory();
      this.clearTraceState();
    },

    clearProgram() {
      this.program = [];
      this.proc1 = [];
      this.recordHistory();
      this.clearTraceState();
    },

    clearTraceState() {
      const hadTraceOrOutcome =
        this.status === "WIN" ||
        this.status === "FAIL" ||
        this.isPaused ||
        this.traceCursor >= 0 ||
        this.traceFrames.length > 0;

      this.traceFrames = [];
      this.traceCursor = -1;
      this.activeBlockId = null;
      this.activeAction = null;
      this.currentCommandIndex = -1;
      this.isPaused = false;
      this.lastRunResult = null;
      if (hadTraceOrOutcome) {
        const level = this.currentLevel;
        if (level) {
          this.robot = { ...level.start };
          this.initInteractiveState();
        }
        this.litGoals = [];
        if (this.status !== "RUNNING") {
          this.status = "IDLE";
        }
      }
    },

    setStatus(status: GameStatus) {
      this.status = status;
    },

    setCurrentCommandIndex(index: number) {
      this.currentCommandIndex = index;
    },

    setActiveAction(action: Command | null) {
      this.activeAction = action;
    },

    setActiveBlockId(id: string | null) {
      this.activeBlockId = id;
    },

    setTrace(frames: TraceFrame[], cursor = -1) {
      this.traceFrames = frames;
      this.traceCursor = cursor;
    },

    setLastRunResult(result: LastRunResult | null) {
      this.lastRunResult = result;
    },

    setPaused(paused: boolean) {
      this.isPaused = paused;
    },

    incrementConsecutiveFails() {
      this.consecutiveFails += 1;
    },

    resetConsecutiveFails() {
      this.consecutiveFails = 0;
    },

    applyTraceFrame(index: number) {
      const level = this.currentLevel;
      if (!level) {
        return;
      }

      if (index < 0 || this.traceFrames.length === 0) {
        this.robot = { ...level.start };
        this.litGoals = [];
        this.initInteractiveState();
        this.activeBlockId = null;
        this.activeAction = null;
        this.currentCommandIndex = -1;
        this.traceCursor = -1;
        return;
      }

      const clamped = Math.max(0, Math.min(index, this.traceFrames.length - 1));
      const frame = this.traceFrames[clamped];
      if (!frame) {
        return;
      }

      this.robot = { ...frame.robot };
      this.litGoals = frame.litGoals.map((g) => ({ ...g }));
      this.interactiveState = { ...frame.interactiveState };
      this.activeBlockId = frame.blockId;
      this.activeAction = frame.command ?? null;

      const topIndex = frame.blockId ? this.program.findIndex((b) => b.id === frame.blockId) : -1;
      this.currentCommandIndex = topIndex >= 0 ? topIndex : -1;
      this.traceCursor = clamped;
    },

    moveRobot(x: number, y: number) {
      this.robot.x = x;
      this.robot.y = y;
    },

    turnRobot(direction: Direction) {
      this.robot.dir = direction;
    },

    lightCell() {
      const { x, y } = this.robot;
      const level = this.currentLevel;
      if (!level) {
        return;
      }

      // Vérifie si c'est un objectif
      const isGoal = level.goals.some((goal) => goal.x === x && goal.y === y);

      if (isGoal) {
        // Ajoute à litGoals si pas déjà allumé
        const alreadyLit = this.litGoals.some((lit) => lit.x === x && lit.y === y);
        if (!alreadyLit) {
          this.litGoals.push({ x, y });
        }
      }
    },

    reset() {
      const level = this.currentLevel;
      if (!level) {
        return;
      }

      this.robot = { ...level.start };
      this.status = "IDLE";
      this.litGoals = [];
      this.currentCommandIndex = -1;
      this.activeAction = null;
      this.activeBlockId = null;
      this.traceFrames = [];
      this.traceCursor = -1;
      this.isPaused = false;
      this.lastRunResult = null;
      this.initInteractiveState();
    },

    resetPosition() {
      const level = this.currentLevel;
      if (!level) {
        return;
      }

      this.robot = { ...level.start };
      this.litGoals = [];
      this.currentCommandIndex = -1;
      this.activeAction = null;
      this.activeBlockId = null;
      this.initInteractiveState();
    },

    setSpeed(speed: number) {
      this.executionSpeed = speed;
    },
  },
});
