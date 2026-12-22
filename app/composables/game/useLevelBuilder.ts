import type {
  Direction,
  Level,
  PaletteToken,
  Position,
  RuneGlyph,
  Tile,
  TileType,
  WorldId,
} from "~/types/game";
import { computed, reactive, ref, shallowRef } from "vue";
import type { LevelValidationReport } from "#shared/engine/levelValidator";
import { validateLevelRules } from "#shared/engine/levelValidator";
import { validateTwoFloorVisibility } from "#shared/engine/tiles";
import { LevelSchema } from "#shared/schemas/level.zod";
import { LEGACY_WORLD_ID_MAP } from "#shared/schemas/world.zod";

export type BuilderTool =
  | TileType
  | "goal"
  | "start"
  | "height_up"
  | "height_down"
  | "rune"
  | "select";

function createGroundTile(x: number, y: number): Tile {
  return {
    x,
    y,
    floor: 0,
    type: "ground",
    height: 0,
    strictGate: false,
    probeMode: false,
  };
}

function createEmptyLayout(size: number): Tile[] {
  const layout: Tile[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      layout.push(createGroundTile(x, y));
    }
  }
  return layout;
}

export function useLevelBuilder() {
  const level = reactive<Level>({
    schemaVersion: 2,
    id: 99,
    code: "C1",
    title: "Nouveau Niveau",
    description: "Programmez Algorune pour allumer tous les objectifs !",
    worldId: "abyssal-sanctum",
    topology: {
      archetype: "open-field",
      lanes: 1,
      floors: 1,
      gridWidth: 5,
      gridHeight: 5,
    },
    layout: createEmptyLayout(5),
    start: { x: 0, y: 0, floor: 0, dir: "E" },
    goals: [
      { id: "g1", x: 4, y: 0, floor: 0, initialLit: false, targetLit: true, optional: false },
    ],
    lightMode: "ignite_only",
    winCondition: { mode: "all_lit" },
    availableBlocks: ["MOVE", "TURN_L", "TURN_R", "JUMP", "LIGHT", "LOOP", "IF_RUNE"],
    maxCommands: 12,
    sealRules: [],
    sampleSolutions: [],
  });

  const selectedTool = shallowRef<BuilderTool>("ground");
  const selectedRune = shallowRef<RuneGlyph>("circle");
  const selectedTilePos = ref<Position | null>(null);
  let idCounter = 0;

  const nextUniqueId = (prefix: string): string => {
    do {
      idCounter += 1;
    } while (
      level.layout.some((t) => t.id === `${prefix}_${idCounter}`) ||
      level.goals.some((g) => g.id === `${prefix}_${idCounter}`)
    );
    return `${prefix}_${idCounter}`;
  };

  const selectedTile = computed<Tile | undefined>(() => {
    const pos = selectedTilePos.value;
    if (!pos) {
      return undefined;
    }
    return level.layout.find((t) => t.x === pos.x && t.y === pos.y && t.floor === pos.floor);
  });

  const setWorld = (worldId: WorldId | string) => {
    if (worldId in LEGACY_WORLD_ID_MAP) {
      level.worldId = LEGACY_WORLD_ID_MAP[worldId as keyof typeof LEGACY_WORLD_ID_MAP];
      return;
    }
    level.worldId = worldId as WorldId;
  };

  const replaceLevel = (next: Level) => {
    const cloned = JSON.parse(JSON.stringify(next)) as Level;
    const record = level as unknown as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (!(key in cloned)) {
        // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
        delete record[key];
      }
    }
    Object.assign(level, cloned);
    selectedTilePos.value = null;
  };

  /**
   * Loads a deep-cloned copy of an existing level (e.g. a campaign level in admin mode)
   * without mutating the source object.
   */
  const loadLevel = (source: Level) => {
    replaceLevel(source);
  };

  const resizeGrid = (newSize: number) => {
    const clamped = Math.max(3, Math.min(40, newSize));
    const newLayout: Tile[] = [];

    for (let y = 0; y < clamped; y++) {
      for (let x = 0; x < clamped; x++) {
        const existingFloor0 = level.layout.find((t) => t.x === x && t.y === y && t.floor === 0);
        if (existingFloor0) {
          newLayout.push(existingFloor0);
        } else {
          newLayout.push(createGroundTile(x, y));
        }
        const existingFloor1 = level.layout.find((t) => t.x === x && t.y === y && t.floor === 1);
        if (existingFloor1) {
          newLayout.push(existingFloor1);
        }
      }
    }

    level.topology.gridWidth = clamped;
    level.topology.gridHeight = clamped;
    level.layout = newLayout;
    level.start.x = Math.min(level.start.x, clamped - 1);
    level.start.y = Math.min(level.start.y, clamped - 1);
    level.goals = level.goals.filter((g) => g.x < clamped && g.y < clamped);
    syncFloorTopology();
    if (
      selectedTilePos.value &&
      (selectedTilePos.value.x >= clamped || selectedTilePos.value.y >= clamped)
    ) {
      selectedTilePos.value = null;
    }
  };

  const nextDirection = (dir: Direction): Direction => {
    const order: Direction[] = ["N", "E", "S", "W"];
    return order[(order.indexOf(dir) + 1) % 4] ?? "N";
  };

  const syncFloorTopology = () => {
    level.topology.floors = level.layout.some((t) => t.floor === 1) ? 2 : 1;
  };

  const applyToolToTile = (clickedTile: Tile) => {
    const tile = level.layout.find(
      (t) => t.x === clickedTile.x && t.y === clickedTile.y && t.floor === clickedTile.floor,
    );
    if (!tile) {
      return;
    }

    selectedTilePos.value = { x: tile.x, y: tile.y, floor: tile.floor };

    switch (selectedTool.value) {
      case "select":
        break;

      case "goal": {
        const idx = level.goals.findIndex(
          (g) => g.x === tile.x && g.y === tile.y && g.floor === tile.floor,
        );
        if (idx !== -1) {
          level.goals.splice(idx, 1);
        } else {
          if (tile.type === "void") {
            tile.type = "ground";
          }
          level.goals.push({
            id: nextUniqueId("g"),
            x: tile.x,
            y: tile.y,
            floor: tile.floor,
            initialLit: false,
            targetLit: true,
            optional: false,
          });
        }
        break;
      }

      case "start": {
        if (tile.type === "void") {
          tile.type = "ground";
        }
        if (
          level.start.x === tile.x &&
          level.start.y === tile.y &&
          level.start.floor === tile.floor
        ) {
          level.start.dir = nextDirection(level.start.dir);
        } else {
          level.start.x = tile.x;
          level.start.y = tile.y;
          level.start.floor = tile.floor;
        }
        break;
      }

      case "height_up": {
        if (tile.type !== "void") {
          tile.height = Math.min(3, tile.height + 1);
          tile.floor = tile.height >= 2 ? 1 : 0;
          syncFloorTopology();
        }
        break;
      }

      case "height_down": {
        if (tile.type !== "void") {
          tile.height = Math.max(0, tile.height - 1);
          tile.floor = tile.height >= 2 ? 1 : 0;
          syncFloorTopology();
        }
        break;
      }

      case "rune": {
        if (tile.type !== "void") {
          tile.sensorRune = tile.sensorRune === selectedRune.value ? undefined : selectedRune.value;
        }
        break;
      }

      case "ground":
      case "void": {
        const isStartTile =
          tile.x === level.start.x && tile.y === level.start.y && tile.floor === level.start.floor;
        const targetType: TileType =
          selectedTool.value === "void" && isStartTile ? "ground" : selectedTool.value;
        tile.type = targetType;
        tile.id = undefined;
        tile.targetId = undefined;
        tile.state = undefined;
        tile.linkRune = undefined;
        if (targetType === "void") {
          tile.height = 0;
          tile.floor = 0;
          tile.sensorRune = undefined;
          level.goals = level.goals.filter(
            (g) => !(g.x === tile.x && g.y === tile.y && g.floor === tile.floor),
          );
          syncFloorTopology();
        }
        break;
      }

      case "switch": {
        tile.type = "switch";
        if (!tile.id) {
          tile.id = nextUniqueId("switch");
        }
        if (!tile.targetId) {
          tile.targetId = level.layout.find((t) => t.type === "door")?.id ?? "door_1";
        }
        if (!tile.linkRune) {
          tile.linkRune = selectedRune.value;
        }
        tile.state = undefined;
        break;
      }

      case "door": {
        tile.type = "door";
        if (!tile.id) {
          tile.id = nextUniqueId("door");
        }
        tile.state = false;
        tile.targetId = undefined;
        if (!tile.linkRune) {
          tile.linkRune = selectedRune.value;
        }
        break;
      }

      case "teleport": {
        tile.type = "teleport";
        if (!tile.id) {
          tile.id = nextUniqueId("tp");
        }
        if (!tile.targetId) {
          const otherTeleports = level.layout.filter(
            (t) => t.type === "teleport" && t.id && t.id !== tile.id,
          );
          const unpaired = otherTeleports.find(
            (t) => !t.targetId || !level.layout.some((o) => o.id === t.targetId),
          );
          if (unpaired?.id) {
            tile.targetId = unpaired.id;
            unpaired.targetId = tile.id;
            const sharedRune = unpaired.linkRune ?? selectedRune.value;
            tile.linkRune = sharedRune;
            unpaired.linkRune = sharedRune;
          } else {
            const suffix = Number(tile.id.split("_").pop() ?? "1");
            tile.targetId = `tp_${Number.isFinite(suffix) ? suffix + 1 : 2}`;
          }
        }
        if (!tile.linkRune) {
          tile.linkRune = selectedRune.value;
        }
        tile.state = undefined;
        break;
      }

      case "cracked": {
        tile.type = "cracked";
        if (!tile.id) {
          tile.id = nextUniqueId("cracked");
        }
        tile.state = true;
        tile.targetId = undefined;
        tile.linkRune = undefined;
        break;
      }

      case "shard": {
        tile.type = "shard";
        if (!tile.id) {
          tile.id = nextUniqueId("shard");
        }
        tile.state = true;
        break;
      }

      case "echo_monolith":
      case "exit":
      case "threshold_gate":
      case "whisper_gate": {
        tile.type = selectedTool.value;
        if (!tile.id) {
          tile.id = nextUniqueId(selectedTool.value);
        }
        break;
      }
    }
  };

  const toggleAvailableBlock = (block: PaletteToken) => {
    const idx = level.availableBlocks.indexOf(block);
    if (idx !== -1) {
      if (level.availableBlocks.length > 1) {
        level.availableBlocks.splice(idx, 1);
      }
    } else {
      level.availableBlocks.push(block);
    }
  };

  const validateLevel = () => {
    const result = LevelSchema.safeParse(level);
    if (!result.success) {
      return {
        valid: false,
        errors: result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
      };
    }
    const visibilityErrors = validateTwoFloorVisibility(result.data);
    if (visibilityErrors.length > 0) {
      return {
        valid: false,
        errors: visibilityErrors.map((e) => `(${e.x}, ${e.y}): ${e.reason}`),
      };
    }
    if (level.goals.length === 0 && !level.layout.some((t) => t.type === "exit")) {
      return {
        valid: false,
        errors: ["Ajoutez au moins un objectif (Balise ou Sortie) sur la grille."],
      };
    }
    return { valid: true, errors: [] as string[] };
  };

  /**
   * Runs the full shared rule validator and solution complexity analyzer against
   * a snapshot of the current builder level.
   */
  const validateRules = (): LevelValidationReport => {
    const snapshot = JSON.parse(JSON.stringify(level)) as Level;
    return validateLevelRules(snapshot);
  };

  const exportJson = (): string => {
    return JSON.stringify(level, null, 2);
  };

  const importJson = (raw: string): { ok: boolean; error?: string } => {
    try {
      const parsed: unknown = JSON.parse(raw);
      const result = LevelSchema.safeParse(parsed);
      if (!result.success) {
        return {
          ok: false,
          error: result.error.issues.map((i) => i.message).join(", "),
        };
      }

      replaceLevel(result.data);
      return { ok: true };
    } catch (e) {
      return {
        ok: false,
        error: e instanceof Error ? e.message : "JSON invalide",
      };
    }
  };

  return {
    level,
    selectedTool,
    selectedRune,
    selectedTilePos,
    selectedTile,
    setWorld,
    loadLevel,
    resizeGrid,
    applyToolToTile,
    toggleAvailableBlock,
    validateLevel,
    validateRules,
    exportJson,
    importJson,
  };
}
