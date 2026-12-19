import type { Command, GameStatus, Level, Position, Robot, Tile } from "../schemas/level.zod";
import type { MemoryState } from "../schemas/program.zod";

export type { GameStatus, Robot };

export type RobotMood = "idle" | "win" | "bonk" | "dizzy" | "confused";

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
}

export interface StageEvents {
  "tile-click": [tile: Tile];
  "update:zoom": [zoom: number];
}
