import type {
  BigOSeal,
  Command,
  GameStatus,
  Level,
  Position,
  Robot,
  Tile,
} from "../schemas/level.zod";
import type { MemoryState } from "../schemas/program.zod";
import type { RuneGlyph } from "../schemas/world.zod";

export type { GameStatus, Robot };

export type RobotMood = "idle" | "win" | "bonk" | "dizzy" | "confused";

export interface StageOracleState {
  running: boolean;
  caseIndex: number;
  total: number;
  passed?: boolean;
  earnedBigO?: BigOSeal;
  failedCaseIndex?: number;
}

export interface StageProps {
  level?: Level;
  robot: Robot;
  litLampIds: string[];
  interactiveState?: Record<string, boolean>;
  dynamicSensorWords?: Record<string, string>;
  vars?: MemoryState;
  shardsCollected?: number;
  spokenBubble?: string | null;
  activeAction?: Command | null;
  robotMood?: RobotMood;
  stepDurationMs?: number;
  interactive?: boolean;
  showVoidGrid?: boolean;
  selectedTilePos?: Position | null;
  fullBleed?: boolean;
  hideWorldBadge?: boolean;
  zoom?: number;
  highlightGlyph?: RuneGlyph | null;
  oracleState?: StageOracleState | null;
  cosmeticAccent?: string | null;
  showCrown?: boolean;
}

export interface StageEvents {
  "tile-click": [tile: Tile];
  "update:zoom": [zoom: number];
}
