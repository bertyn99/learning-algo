import type { NearMissHint } from "#shared/engine/nearMiss";
import type { ScoreEvaluation } from "#shared/engine/scoring";
import type { FailReason, InputValue, PendingInputPrompt } from "#shared/engine/vm";
import type { StageOracleState } from "#shared/ports/stage.port";
import type { BlackBoxMode } from "#shared/schemas/level.zod";
import type { ConceptId } from "#shared/schemas/progress.zod";
import type {
  Command,
  Direction,
  Floor,
  GameStatus,
  Level,
  MemoryState,
  PaletteToken,
  ProgramBlock,
  Robot,
  TraceFrame,
} from "~/types/game";
import { defineStore } from "pinia";
import { toRaw } from "vue";
import { getClientScopeKey } from "~/utils/appScope";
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
  branch?: "then" | "else";
}

export interface LastRunResult {
  status: "WIN" | "FAIL";
  failReason?: FailReason;
  steps: number;
  score?: ScoreEvaluation;
  elapsedSec?: number;
  nearMissHint?: NearMissHint | null;
}

export type OracleRunState = StageOracleState;

const parsedLevels = LevelsSchema.safeParse(levelsData);
if (!parsedLevels.success) {
  console.error(
    "[Algorune] Failed to parse levels.json against v2 LevelsSchema:",
    parsedLevels.error,
  );
}
const VALIDATED_LEVELS: readonly Level[] = Object.freeze(
  parsedLevels.success ? parsedLevels.data : [],
);
const CAMPAIGN_LEVELS_SORTED: readonly Level[] = Object.freeze(
  [...VALIDATED_LEVELS].filter((l) => l.id < 90).sort((a, b) => a.id - b.id),
);
const BASE_LEVELS_BY_ID = new Map<number, Level>(VALIDATED_LEVELS.map((l) => [l.id, l]));

function findLevelById(dynamicLevels: Record<number, Level>, id: number): Level | undefined {
  return dynamicLevels[id] ?? BASE_LEVELS_BY_ID.get(id);
}

const historyManagers = new WeakMap<object, ProgramHistory>();

function getHistoryManager(): ProgramHistory {
  const key = getClientScopeKey();
  let manager = historyManagers.get(key);
  if (!manager) {
    manager = new ProgramHistory();
    historyManagers.set(key, manager);
  }
  return manager;
}

function cloneValue<T>(value: T): T {
  const raw = toRaw(value);
  try {
    return structuredClone(raw);
  } catch {
    return JSON.parse(JSON.stringify(raw)) as T;
  }
}

function initialLitIds(level: Level | undefined): string[] {
  if (!level) {
    return [];
  }
  return level.goals.filter((g) => g.initialLit).map((g) => g.id);
}

export const useGameStore = defineStore("game", {
  state: () => ({
    /** Only runtime-added/overridden levels (custom, daily, echo) live in SSR/reactive state. */
    dynamicLevels: {} as Record<number, Level>,
    /** Reactive isolated clone of the single active level (~1/40th of the old SSR payload). */
    activeLevel: null as Level | null,
    currentLevelId: 1,
    robot: {
      x: 0,
      y: 0,
      floor: 0,
      dir: "N" as const,
    } as Robot,
    program: [] as ProgramBlock[],
    proc1: [] as ProgramBlock[],
    status: "IDLE" as GameStatus,
    litLampIds: [] as string[],
    vars: { A: 0, B: 0, E: "" } as MemoryState,
    shardsCollected: 0,
    inputTape: [] as InputValue[],
    pendingPrompt: null as PendingInputPrompt | null,
    promptFrameIndex: -1,
    promptTriggeredByStep: false,
    spokenBubble: null as string | null,
    oracleState: { running: false, caseIndex: 0, total: 0 } as OracleRunState,
    executionSpeed: 450,
    currentCommandIndex: -1,
    activeAction: null as Command | null,
    activeBlockId: null as string | null,
    interactiveState: {} as Record<string, boolean>,
    dynamicSensorWords: {} as Record<string, string>,
    traceFrames: [] as TraceFrame[],
    traceCursor: -1,
    isPaused: false,
    lastRunResult: null as LastRunResult | null,
    consecutiveFails: 0,
    sessionMode: "campaign" as "campaign" | "custom" | "daily" | "echo",
    dailyDateKey: null as string | null,
    dailyMode: null as BlackBoxMode | null,
    echoConceptId: null as ConceptId | null,
    probesUsed: 0,
    revealedTileKeys: [] as string[],
    levelLoadedAt: 0,
    historyVersion: 0,
    runEpoch: 0,
  }),

  getters: {
    levels(state): readonly Level[] {
      const overrides = state.dynamicLevels;
      if (Object.keys(overrides).length === 0) {
        return VALIDATED_LEVELS;
      }
      const merged = new Map<number, Level>(BASE_LEVELS_BY_ID);
      for (const [key, lvl] of Object.entries(overrides)) {
        merged.set(Number(key), lvl);
      }
      return Array.from(merged.values());
    },

    currentLevel(state): Level | undefined {
      if (state.activeLevel && state.activeLevel.id === state.currentLevelId) {
        return state.activeLevel;
      }
      return findLevelById(state.dynamicLevels, state.currentLevelId);
    },

    canExecute(state): boolean {
      return (
        state.status !== "RUNNING" &&
        state.status !== "WAITING_FOR_INPUT" &&
        state.program.length > 0
      );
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

    campaignLevels(state): readonly Level[] {
      const overrides = state.dynamicLevels;
      const hasCampaignOverride = Object.keys(overrides).some((k) => Number(k) < 90);
      if (!hasCampaignOverride) {
        return CAMPAIGN_LEVELS_SORTED;
      }
      return CAMPAIGN_LEVELS_SORTED.map((lvl) => overrides[lvl.id] ?? lvl);
    },

    hasNextLevel(state): boolean {
      const currentIndex = CAMPAIGN_LEVELS_SORTED.findIndex((l) => l.id === state.currentLevelId);
      return currentIndex !== -1 && currentIndex < CAMPAIGN_LEVELS_SORTED.length - 1;
    },
  },

  actions: {
    loadLevel(
      levelId: number,
      options?: {
        sessionMode?: "campaign" | "custom" | "daily" | "echo";
        dailyDateKey?: string | null;
        dailyMode?: BlackBoxMode | null;
        echoConceptId?: ConceptId | null;
      },
    ) {
      const source = findLevelById(this.dynamicLevels, levelId);
      if (!source) {
        return;
      }
      const level = cloneValue(source);

      this.currentLevelId = levelId;
      this.activeLevel = level;
      this.runEpoch += 1;
      this.robot = { ...level.start };
      this.program = level.starterProgram ? cloneValue(level.starterProgram) : [];
      this.proc1 = level.starterProc1 ? cloneValue(level.starterProc1) : [];
      this.status = "IDLE";
      this.litLampIds = initialLitIds(level);
      this.vars = { A: 0, B: 0, E: "" };
      this.shardsCollected = 0;
      this.inputTape = [];
      this.pendingPrompt = null;
      this.promptFrameIndex = -1;
      this.promptTriggeredByStep = false;
      this.spokenBubble = null;
      this.oracleState = { running: false, caseIndex: 0, total: 0 };
      this.currentCommandIndex = -1;
      this.activeAction = null;
      this.activeBlockId = null;
      this.traceFrames = [];
      this.traceCursor = -1;
      this.isPaused = false;
      this.lastRunResult = null;
      this.consecutiveFails = 0;
      const nextSessionMode = options?.sessionMode ?? (level.id >= 90 ? "custom" : "campaign");
      this.sessionMode = nextSessionMode;
      if (nextSessionMode === "daily" || nextSessionMode === "echo") {
        this.dailyDateKey = options?.dailyDateKey ?? this.dailyDateKey;
        this.dailyMode = options?.dailyMode ?? level.blackBox?.mode ?? "reverse_replay";
        this.echoConceptId =
          nextSessionMode === "echo" ? (options?.echoConceptId ?? this.echoConceptId) : null;
      } else {
        this.dailyDateKey = null;
        this.dailyMode = null;
        this.echoConceptId = null;
      }
      this.probesUsed = 0;
      this.revealedTileKeys = [];
      this.levelLoadedAt = Date.now();
      this.dynamicSensorWords = {};
      this.initInteractiveState();
      this.resetHistory();
    },

    upsertLevel(rawLevel: Level): Level {
      const normalized = LevelSchema.parse(rawLevel);
      this.dynamicLevels[normalized.id] = normalized;
      if (this.currentLevelId === normalized.id) {
        this.activeLevel = cloneValue(normalized);
      }
      return normalized;
    },

    loadCustomLevel(customLevel: Level) {
      const cloned = this.upsertLevel(customLevel);
      this.loadLevel(cloned.id, { sessionMode: "custom" });
    },

    loadDailyLevel(dailyLevel: Level, dateKey: string) {
      const cloned = this.upsertLevel(dailyLevel);
      this.loadLevel(cloned.id, {
        sessionMode: "daily",
        dailyDateKey: dateKey,
        dailyMode: cloned.blackBox?.mode ?? "reverse_replay",
      });
    },

    loadEchoReviewLevel(echoLevel: Level, dateKey: string, conceptId: ConceptId) {
      const cloned = this.upsertLevel(echoLevel);
      this.loadLevel(cloned.id, {
        sessionMode: "echo",
        dailyDateKey: dateKey,
        dailyMode: cloned.blackBox?.mode ?? "reverse_replay",
        echoConceptId: conceptId,
      });
    },

    recordProbeDiscovery(keys: readonly string[]) {
      this.probesUsed += 1;
      if (keys.length === 0) return;
      this.revealedTileKeys = Array.from(new Set([...this.revealedTileKeys, ...keys]));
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

    addCommand(token: PaletteToken, target: "main" | "proc1" = "main") {
      const level = this.currentLevel;
      if (
        !level ||
        this.status === "RUNNING" ||
        this.programLength >= level.maxCommands ||
        (level.availableBlocks.length > 0 && !level.availableBlocks.includes(token))
      ) {
        return;
      }
      const block = createProgramBlock(token);
      if (target === "proc1") {
        this.proc1.push(block);
      } else {
        this.program.push(block);
      }
      this.recordHistory();
      this.clearTraceState();
    },

    insertBlock(token: PaletteToken, target: InsertTarget = { root: "main" }): boolean {
      const level = this.currentLevel;
      if (
        !level ||
        this.status === "RUNNING" ||
        this.programLength >= level.maxCommands ||
        (level.availableBlocks.length > 0 && !level.availableBlocks.includes(token))
      ) {
        return false;
      }

      const block = createProgramBlock(token);
      const branch = target.branch ?? "then";

      if (target.containerId) {
        if (target.root === "proc1") {
          const result = insertBlockIntoContainer(this.proc1, target.containerId, block, branch);
          this.proc1 = result.inserted ? result.blocks : [...this.proc1, block];
        } else {
          const result = insertBlockIntoContainer(this.program, target.containerId, block, branch);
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
        this.status === "WAITING_FOR_INPUT" ||
        this.isPaused ||
        this.traceCursor >= 0 ||
        this.traceFrames.length > 0;

      this.runEpoch += 1;
      this.traceFrames = [];
      this.traceCursor = -1;
      this.activeBlockId = null;
      this.activeAction = null;
      this.currentCommandIndex = -1;
      this.isPaused = false;
      this.lastRunResult = null;
      this.inputTape = [];
      this.pendingPrompt = null;
      this.promptFrameIndex = -1;
      this.promptTriggeredByStep = false;
      this.spokenBubble = null;
      this.dynamicSensorWords = {};
      this.oracleState = { running: false, caseIndex: 0, total: 0 };

      if (hadTraceOrOutcome) {
        const level = this.currentLevel;
        if (level) {
          this.robot = { ...level.start };
          this.litLampIds = initialLitIds(level);
          this.initInteractiveState();
        } else {
          this.litLampIds = [];
        }
        this.vars = { A: 0, B: 0, E: "" };
        this.shardsCollected = 0;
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

    setPendingPrompt(prompt: PendingInputPrompt | null, frameIndex = -1, byStep = false) {
      this.pendingPrompt = prompt;
      this.promptFrameIndex = frameIndex;
      this.promptTriggeredByStep = byStep;
    },

    setOracleState(oracleState: OracleRunState) {
      this.oracleState = oracleState;
    },

    appendInput(value: InputValue) {
      this.inputTape = [...this.inputTape, value];
    },

    truncateInputTape(index: number) {
      this.inputTape = this.inputTape.slice(0, Math.max(0, index));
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
        this.litLampIds = initialLitIds(level);
        this.vars = { A: 0, B: 0, E: "" };
        this.shardsCollected = 0;
        this.spokenBubble = null;
        this.dynamicSensorWords = {};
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
      this.litLampIds = [...frame.litLampIds];
      this.interactiveState = { ...frame.interactiveState };
      this.dynamicSensorWords = { ...frame.dynamicSensorWords };
      this.vars = { ...frame.vars };
      this.shardsCollected = frame.shardsCollected;
      this.spokenBubble = frame.spokenText ?? null;
      this.activeBlockId = frame.blockId;
      this.activeAction = frame.command ?? null;

      const topIndex = frame.blockId ? this.program.findIndex((b) => b.id === frame.blockId) : -1;
      this.currentCommandIndex = topIndex >= 0 ? topIndex : -1;
      this.traceCursor = clamped;
    },

    moveRobot(x: number, y: number, floor?: Floor) {
      this.robot.x = x;
      this.robot.y = y;
      if (floor !== undefined) {
        this.robot.floor = floor;
      }
    },

    turnRobot(direction: Direction) {
      this.robot.dir = direction;
    },

    reset() {
      const level = this.currentLevel;
      if (!level) {
        return;
      }

      this.runEpoch += 1;
      this.robot = { ...level.start };
      this.status = "IDLE";
      this.litLampIds = initialLitIds(level);
      this.vars = { A: 0, B: 0, E: "" };
      this.shardsCollected = 0;
      this.inputTape = [];
      this.pendingPrompt = null;
      this.promptFrameIndex = -1;
      this.promptTriggeredByStep = false;
      this.spokenBubble = null;
      this.dynamicSensorWords = {};
      this.oracleState = { running: false, caseIndex: 0, total: 0 };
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
      this.litLampIds = initialLitIds(level);
      this.vars = { A: 0, B: 0, E: "" };
      this.shardsCollected = 0;
      this.spokenBubble = null;
      this.dynamicSensorWords = {};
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
