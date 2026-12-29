import type {
  BigOSeal,
  Command,
  GameStatus,
  Level,
  Position,
  Robot,
  Tile,
  VeiledFeature,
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
  scarfColor?: string | null;
  eyeColor?: string | null;
  showCrown?: boolean;
  /** Optional read-only Ghost Sprite Bot used by Reverse / Black-Box Echo Replays */
  ghostRobot?: Robot | null;
  /** Optional lamp IDs lit during Ghost Replay preview */
  ghostLitLampIds?: string[];
  /** Black-Box semantic features masked until observed via free Probe runs */
  veiledFeatures?: VeiledFeature[];
  /** Tile keys (`x,y,floor` or `tile.id`) unveiled during the current Black-Box session */
  revealedTileKeys?: string[];
}

export interface StageEvents {
  "tile-click": [tile: Tile];
  "update:zoom": [zoom: number];
}
