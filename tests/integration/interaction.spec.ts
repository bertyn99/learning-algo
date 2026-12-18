import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useGameEngine } from "../../app/composables/useGameEngine";
import { useGameStore } from "../../app/stores/game";

vi.stubGlobal("useToast", () => ({
  add: vi.fn(),
}));

describe("Interaction Integration", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    const store = useGameStore();
    store.setSpeed(0);
  });

  it("should toggle door state via switch", async () => {
    const store = useGameStore();
    store.loadLevel(1);

    const switchTile = store.currentLevel?.layout.find((t) => t.x === 1 && t.y === 0);
    if (switchTile) {
      switchTile.type = "switch";
      switchTile.targetId = "door1";
    }
    const doorTile = store.currentLevel?.layout.find((t) => t.x === 2 && t.y === 0);
    if (doorTile) {
      doorTile.type = "door";
      doorTile.id = "door1";
      doorTile.state = false;
    }
    store.initInteractiveState();

    const engine = useGameEngine();
    store.robot = { x: 0, y: 0, floor: 0, dir: "E" };
    await engine.executeCommand("MOVE");
    expect(store.robot.x).toBe(1);
    expect(store.interactiveState["door1"]).toBe(true);

    await engine.executeCommand("MOVE");
    expect(store.robot.x).toBe(2);
  });

  it("should teleport robot correctly", async () => {
    const store = useGameStore();
    store.loadLevel(4); // 5x5 open field

    const tele1 = store.currentLevel?.layout.find((t) => t.x === 1 && t.y === 0);
    if (tele1) {
      tele1.type = "teleport";
      tele1.targetId = "tele2";
    }
    const tele2 = store.currentLevel?.layout.find((t) => t.x === 3 && t.y === 3);
    if (tele2) {
      tele2.id = "tele2";
      tele2.type = "ground";
    }

    const engine = useGameEngine();
    store.robot = { x: 0, y: 0, floor: 0, dir: "E" };

    await engine.executeCommand("MOVE");
    expect(store.robot.x).toBe(3);
    expect(store.robot.y).toBe(3);
  });

  it("should break cracked tile on leave", async () => {
    const store = useGameStore();
    store.loadLevel(1);

    const cracked = store.currentLevel?.layout.find((t) => t.x === 1 && t.y === 0);
    if (cracked) {
      cracked.type = "cracked";
      cracked.id = "crack1";
      cracked.state = true;
    }
    store.initInteractiveState();

    const engine = useGameEngine();
    store.robot = { x: 0, y: 0, floor: 0, dir: "E" };

    await engine.executeCommand("MOVE");
    expect(store.robot.x).toBe(1);
    expect(store.interactiveState["crack1"]).toBe(true);

    await engine.executeCommand("MOVE");
    expect(store.robot.x).toBe(2);
    expect(store.interactiveState["crack1"]).toBe(false);

    store.turnRobot("W");
    const success = await engine.executeCommand("MOVE");
    expect(success).toBe(false);
    expect(store.robot.x).toBe(2);
  });

  it("should reset interactive states on level reset", async () => {
    const store = useGameStore();
    store.loadLevel(1);

    const doorTile = store.currentLevel?.layout.find((t) => t.x === 1 && t.y === 0);
    if (doorTile) {
      doorTile.type = "door";
      doorTile.id = "door1";
      doorTile.state = false;
    }
    store.initInteractiveState();

    store.setInteractiveState("door1", true);
    expect(store.interactiveState["door1"]).toBe(true);

    store.reset();
    expect(store.interactiveState["door1"]).toBe(false);
  });

  it("should execute P1 procedures, IF_ELSE blocks, and recover from FAIL on re-run", async () => {
    const store = useGameStore();
    const base = store.levels[0]!;
    store.loadCustomLevel({
      ...base,
      id: 96,
      topology: { archetype: "lanes", lanes: 1, floors: 1, gridWidth: 5, gridHeight: 1 },
      layout: [
        {
          x: 0,
          y: 0,
          floor: 0,
          type: "ground",
          height: 0,
          sensorRune: "circle",
          strictGate: false,
          probeMode: false,
        },
        { x: 1, y: 0, floor: 0, type: "ground", height: 1, strictGate: false, probeMode: false },
        {
          x: 2,
          y: 0,
          floor: 0,
          type: "ground",
          height: 1,
          sensorRune: "circle",
          strictGate: false,
          probeMode: false,
        },
        { x: 3, y: 0, floor: 0, type: "ground", height: 0, strictGate: false, probeMode: false },
        { x: 4, y: 0, floor: 0, type: "ground", height: 0, strictGate: false, probeMode: false },
      ],
      start: { x: 0, y: 0, floor: 0, dir: "E" },
      goals: [
        { id: "g1", x: 4, y: 0, floor: 0, initialLit: false, targetLit: true, optional: false },
      ],
      availableBlocks: ["MOVE", "JUMP", "LIGHT", "IF_RUNE", "PROC_1"],
      maxCommands: 10,
    });
    store.setSpeed(0);

    const engine = useGameEngine();

    store.setProgram([{ id: "f1", type: "COMMAND", command: "MOVE" }]);
    await engine.execute();
    expect(store.status).toBe("FAIL");

    store.setProc1([
      {
        id: "p_if",
        type: "IF_ELSE",
        condition: { kind: "on_rune", rune: "circle" },
        children: [{ id: "p_jmp", type: "COMMAND", command: "JUMP" }],
      },
      { id: "p_mv", type: "COMMAND", command: "MOVE" },
    ]);
    store.setProgram([
      { id: "m_1", type: "PROC_CALL", proc: "P1" },
      { id: "m_2", type: "PROC_CALL", proc: "P1" },
      { id: "m_3", type: "COMMAND", command: "LIGHT" },
    ]);

    await engine.execute();
    expect(store.status).toBe("WIN");
    expect(store.robot.x).toBe(4);
    expect(store.litLampIds).toEqual(["g1"]);
  });
});
