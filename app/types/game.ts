import type { TraceFrame } from '#shared/engine/vm'
import type {
  Command,
  GameStatus,
  Position,
  ProgramBlock,
  Robot,
} from '#shared/schemas/level.zod'

export type { TraceFrame } from '#shared/engine/vm'

export type {
  AvailableBlock,
  BigOSeal,
  BlockType,
  Command,
  Direction,
  GameStatus,
  Level,
  LevelData,
  LevelProgram,
  LocalizedText,
  Position,
  ProgramBlock,
  Robot,
  SealRule,
  Tile,
  TileType,
} from '#shared/schemas/level.zod'

export type {
  RuneGlyph,
  WorldId,
  WorldTheme,
  WorldTilePalette,
} from '#shared/schemas/world.zod'

export interface GameState {
  currentLevelId: number
  robot: Robot
  program: ProgramBlock[]
  proc1: ProgramBlock[]
  status: GameStatus
  litGoals: Position[]
  executionSpeed: number
  currentCommandIndex: number
  activeAction: Command | null
  activeBlockId: string | null
  interactiveState: Record<string, boolean>
  traceFrames: TraceFrame[]
  traceCursor: number
}
