import type { Level, Tile } from "#shared/schemas/level.zod";
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import GameViewport from "~/components/game/GameViewport.vue";

function makeTile(partial: Partial<Tile> & Pick<Tile, "x" | "y" | "type" | "height">): Tile {
  return {
    floor: partial.height >= 2 ? 1 : 0,
    strictGate: false,
    probeMode: false,
    ...partial,
  };
}

function makeTestLevel(overrides: Partial<Level> = {}): Level {
  return {
    schemaVersion: 2,
    id: 1,
    code: "T.1",
    title: { fr: "Sanctuaire Test", en: "Test Sanctum" },
    description: { fr: "Allumez la balise", en: "Light the beacon" },
    worldId: "abyssal-sanctum",
    topology: { archetype: "open-field", lanes: 1, floors: 1, gridWidth: 3, gridHeight: 3 },
    layout: [
      makeTile({ x: 0, y: 0, type: "ground", height: 0 }),
      makeTile({ x: 1, y: 0, type: "ground", height: 1, sensorRune: "diamond" }),
      makeTile({
        x: 2,
        y: 0,
        type: "switch",
        height: 0,
        id: "sw_1",
        targetId: "door_1",
        linkRune: "circle",
      }),
      makeTile({
        x: 0,
        y: 1,
        type: "door",
        height: 0,
        id: "door_1",
        state: false,
        linkRune: "circle",
      }),
      makeTile({ x: 1, y: 1, type: "ground", height: 0 }),
      makeTile({ x: 2, y: 1, type: "void", height: 0 }),
      makeTile({ x: 0, y: 2, type: "ground", height: 0 }),
      makeTile({ x: 1, y: 2, type: "ground", height: 0 }),
      makeTile({ x: 2, y: 2, type: "ground", height: 0 }),
    ],
    start: { x: 0, y: 0, floor: 0, dir: "E" },
    goals: [
      { id: "g1", x: 2, y: 2, floor: 0, initialLit: false, targetLit: true, optional: false },
    ],
    lightMode: "ignite_only",
    winCondition: { mode: "all_lit" },
    availableBlocks: ["MOVE", "TURN_L", "TURN_R", "JUMP", "LIGHT", "IF_RUNE"],
    maxCommands: 8,
    sealRules: [],
    sampleSolutions: [],
    ...overrides,
  };
}

describe("gameViewport Component (Decoupled)", () => {
  it("mounts cleanly without Pinia store using StageProps", () => {
    const level = makeTestLevel();
    const wrapper = mount(GameViewport, {
      props: {
        level,
        robot: { x: 0, y: 0, floor: 0, dir: "E" },
        litLampIds: [],
        interactiveState: {},
        activeAction: null,
        stepDurationMs: 300,
      },
      global: { stubs: { UIcon: true } },
    });

    expect(wrapper.exists()).toBe(true);
    expect(wrapper.findAll(".tile-container").length).toBe(level.layout.length);
    expect(wrapper.find(".robot-container").exists()).toBe(true);
  });

  it("does not render tiles when level is undefined", () => {
    const wrapper = mount(GameViewport, {
      props: {
        level: undefined,
        robot: { x: 0, y: 0, floor: 0, dir: "N" },
        litLampIds: [],
      },
      global: { stubs: { UIcon: true } },
    });

    expect(wrapper.find(".tile-container").exists()).toBe(false);
  });

  it("computes robot zIndex above its current tile", () => {
    const level = makeTestLevel();
    const wrapper = mount(GameViewport, {
      props: {
        level,
        robot: { x: 1, y: 0, floor: 0, dir: "E" },
        litLampIds: [],
      },
      global: { stubs: { UIcon: true } },
    });

    const tiles = wrapper.findAll(".tile-container");
    const tile10Style =
      tiles
        .find((t) => (t.attributes("style") || "").includes("z-index: 104"))
        ?.attributes("style") || "";
    const robotStyle = wrapper.find(".robot-container").attributes("style") || "";

    // tile (1,0) floor 0 height 1 -> zIndex 104; robot -> zIndex 106
    expect(tile10Style).toContain("z-index: 104");
    expect(robotStyle).toContain("z-index: 106");
  });

  it("renders switch as dormant amber when target door is closed and mint when open", async () => {
    const level = makeTestLevel();
    const wrapper = mount(GameViewport, {
      props: {
        level,
        robot: { x: 0, y: 0, floor: 0, dir: "E" },
        litLampIds: [],
        interactiveState: { door_1: false },
      },
      global: { stubs: { UIcon: true } },
    });

    expect(wrapper.html()).toContain("#F59E0B");

    await wrapper.setProps({ interactiveState: { door_1: true } });
    expect(wrapper.html()).toContain("#8CE5C6");
  });

  it("binds --step-duration CSS variable from stepDurationMs prop", () => {
    const level = makeTestLevel();
    const wrapper = mount(GameViewport, {
      props: {
        level,
        robot: { x: 0, y: 0, floor: 0, dir: "E" },
        litLampIds: [],
        stepDurationMs: 200,
      },
      global: { stubs: { UIcon: true } },
    });

    expect(wrapper.attributes("style")).toContain("--step-duration: 150ms");
  });
});
