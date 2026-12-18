import type { Command, GameStatus, Level, Position, Robot, Tile } from "../schemas/level.zod";

export type { GameStatus, Robot };

export type RobotMood = "idle" | "win" | "bonk" | "dizzy" | "confused";

export interface StageProps {
  level?: Level;
  robot: Robot;
  litGoals: Position[];
  interactiveState?: Record<string, boolean>;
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
}
