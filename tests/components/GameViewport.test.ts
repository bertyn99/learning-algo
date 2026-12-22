import type { Level, Tile } from "#shared/schemas/level.zod";
import { mount, type VueWrapper } from "@vue/test-utils";
import { nextTick } from "vue";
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

describe("gameViewport zoom gesture", () => {
  function mountViewport(extraProps: Record<string, unknown> = {}): VueWrapper {
    return mount(GameViewport, {
      props: {
        level: makeTestLevel(),
        robot: { x: 0, y: 0, floor: 0, dir: "E" },
        litLampIds: [],
        ...extraProps,
      },
      global: { stubs: { UIcon: true } },
    });
  }

  function sceneDiv(wrapper: VueWrapper) {
    const el = wrapper.findAll("div").find((d) => (d.attributes("style") || "").includes("scale("));
    if (!el) throw new Error("scene div not found");
    return el;
  }

  function sceneScale(wrapper: VueWrapper): number {
    const style = sceneDiv(wrapper).attributes("style") || "";
    const match = style.match(/scale\(([\d.]+)\)/);
    return match?.[1] ? Number(match[1]) : Number.NaN;
  }

  function firePointer(wrapper: VueWrapper, type: string, pointerId: number, x: number, y: number) {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, { pointerId, pointerType: "touch", clientX: x, clientY: y });
    wrapper.element.dispatchEvent(event);
  }

  function fireWheel(wrapper: VueWrapper, deltaY: number) {
    const event = new Event("wheel", { bubbles: true, cancelable: true });
    Object.assign(event, { deltaY, deltaMode: 0 });
    wrapper.element.dispatchEvent(event);
  }

  it("zooms with the wheel and emits update:zoom after the debounce", async () => {
    const wrapper = mountViewport();
    expect(sceneScale(wrapper)).toBe(1);

    fireWheel(wrapper, -100);
    await nextTick();
    expect(sceneScale(wrapper)).toBeCloseTo(1.16, 2);
    expect(wrapper.emitted("update:zoom")).toBeUndefined();

    await new Promise((r) => setTimeout(r, 150));
    expect(wrapper.emitted("update:zoom")?.at(-1)).toEqual([1.16]);
  });

  it("tracks pinch 1:1 without transition, then settles and emits on release", async () => {
    const wrapper = mountViewport();
    expect(sceneDiv(wrapper).classes()).toContain("transition-transform");

    firePointer(wrapper, "pointerdown", 1, 100, 100);
    firePointer(wrapper, "pointerdown", 2, 200, 100);
    await nextTick();
    expect(sceneDiv(wrapper).classes()).not.toContain("transition-transform");

    // spread 100 -> 120 means zoom 1 -> 1.2, 1:1 with finger distance
    firePointer(wrapper, "pointermove", 2, 220, 100);
    await nextTick();
    expect(sceneScale(wrapper)).toBeCloseTo(1.2, 2);
    expect(wrapper.emitted("update:zoom")).toBeUndefined();

    firePointer(wrapper, "pointerup", 2, 220, 100);
    await nextTick();
    expect(sceneDiv(wrapper).classes()).toContain("transition-transform");
    expect(sceneScale(wrapper)).toBeCloseTo(1.2, 2);
    expect(wrapper.emitted("update:zoom")?.at(-1)).toEqual([1.2]);

    firePointer(wrapper, "pointerup", 1, 100, 100);
  });

  it("rubber-bands past the max zoom and snaps back on release", async () => {
    const wrapper = mountViewport();
    firePointer(wrapper, "pointerdown", 1, 100, 100);
    firePointer(wrapper, "pointerdown", 2, 200, 100);

    // spread 100 -> 300 means raw zoom 3.0, rubber-banded to 2.5 + 0.5 * 0.35 = 2.675
    firePointer(wrapper, "pointermove", 2, 400, 100);
    await nextTick();
    expect(sceneScale(wrapper)).toBeCloseTo(2.675, 2);

    firePointer(wrapper, "pointerup", 2, 400, 100);
    await nextTick();
    expect(sceneScale(wrapper)).toBeCloseTo(2.5, 2);
    expect(wrapper.emitted("update:zoom")?.at(-1)).toEqual([2.5]);
  });

  it("follows the zoom prop and clamps the wheel at the bounds", async () => {
    const wrapper = mountViewport({ zoom: 2.5 });
    expect(sceneScale(wrapper)).toBeCloseTo(2.5, 2);

    fireWheel(wrapper, -100);
    await nextTick();
    expect(sceneScale(wrapper)).toBeCloseTo(2.5, 2);
    await new Promise((r) => setTimeout(r, 150));
    expect(wrapper.emitted("update:zoom")).toBeUndefined();

    await wrapper.setProps({ zoom: 0.9 });
    expect(sceneScale(wrapper)).toBeCloseTo(0.9, 2);
  });

  it("opens loupe zoom popover with presets and step buttons", async () => {
    const wrapper = mountViewport();
    expect(wrapper.find('[data-testid="camera-zoom-popover"]').exists()).toBe(false);

    await wrapper.find('[data-testid="camera-zoom-toggle-btn"]').trigger("click");
    expect(wrapper.find('[data-testid="camera-zoom-popover"]').exists()).toBe(true);

    const zoomOut = wrapper.find('[data-testid="camera-zoom-out-btn"]');
    const zoomIn = wrapper.find('[data-testid="camera-zoom-in-btn"]');
    const zoomReset = wrapper.find('[data-testid="camera-zoom-reset-btn"]');

    expect(zoomReset.text()).toBe("100%");

    await zoomIn.trigger("click");
    expect(sceneScale(wrapper)).toBeCloseTo(1.25, 2);
    expect(zoomReset.text()).toBe("125%");
    expect(wrapper.emitted("update:zoom")?.at(-1)).toEqual([1.25]);

    await zoomOut.trigger("click");
    expect(sceneScale(wrapper)).toBeCloseTo(1, 2);
    expect(zoomReset.text()).toBe("100%");

    // Selecting a preset applies zoom and closes the popover
    await wrapper.find('[data-testid="camera-zoom-preset-150"]').trigger("click");
    expect(sceneScale(wrapper)).toBeCloseTo(1.5, 2);
    expect(wrapper.emitted("update:zoom")?.at(-1)).toEqual([1.5]);
    expect(wrapper.find('[data-testid="camera-zoom-popover"]').exists()).toBe(false);
  });

  it("scrubs zoom 1:1 without transition, rubber-bands past max, and taps to reset", async () => {
    const wrapper = mountViewport();
    await wrapper.find('[data-testid="camera-zoom-toggle-btn"]').trigger("click");
    const handle = wrapper.find('[data-testid="camera-zoom-reset-btn"]');
    const fireHandle = (type: string, x: number) => {
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.assign(event, {
        pointerId: 7,
        pointerType: "mouse",
        button: 0,
        clientX: x,
        clientY: 0,
      });
      handle.element.dispatchEvent(event);
    };

    fireHandle("pointerdown", 100);
    await nextTick();
    expect(sceneDiv(wrapper).classes()).not.toContain("transition-transform");

    // Drag right 50px -> +0.5 zoom (1.0 -> 1.5), 1:1 without emitting yet
    fireHandle("pointermove", 150);
    await nextTick();
    expect(sceneScale(wrapper)).toBeCloseTo(1.5, 2);
    expect(wrapper.emitted("update:zoom")).toBeUndefined();

    // Drag past max (200px -> raw 3.0 -> rubber-banded 2.5 + 0.5 * 0.35 = 2.675)
    fireHandle("pointermove", 300);
    await nextTick();
    expect(sceneScale(wrapper)).toBeCloseTo(2.675, 2);

    // Release settles back to MAX_ZOOM (2.5) with transition re-enabled
    fireHandle("pointerup", 300);
    await nextTick();
    expect(sceneDiv(wrapper).classes()).toContain("transition-transform");
    expect(sceneScale(wrapper)).toBeCloseTo(2.5, 2);
    expect(wrapper.emitted("update:zoom")?.at(-1)).toEqual([2.5]);

    // Quick tap (< 4px move) resets zoom to 100%
    fireHandle("pointerdown", 100);
    fireHandle("pointerup", 101);
    await nextTick();
    expect(sceneScale(wrapper)).toBeCloseTo(1, 2);
    expect(wrapper.emitted("update:zoom")?.at(-1)).toEqual([1]);
  });
});
