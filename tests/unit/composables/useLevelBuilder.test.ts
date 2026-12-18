import { describe, expect, it } from "vitest";
import { useLevelBuilder } from "~/composables/game/useLevelBuilder";
import { getWorldTheme, WORLD_LIST } from "~/data/worlds";

describe("World Themes", () => {
  it("provides 7 distinct world themes (6 campaign + Master's Sanctum)", () => {
    expect(WORLD_LIST.length).toBe(7);
  });

  it("falls back to abyssal-sanctum when worldId is undefined", () => {
    const theme = getWorldTheme(undefined);
    expect(theme.id).toBe("abyssal-sanctum");
  });

  it("maps legacy worldIds to canonical Ruin Worlds", () => {
    expect(getWorldTheme("cyber-grid").id).toBe("abyssal-sanctum");
    expect(getWorldTheme("plasma-foundry").id).toBe("ember-forge");
    expect(getWorldTheme("quantum-core").id).toBe("astral-observatory");
    expect(getWorldTheme("emerald-matrix").id).toBe("sunken-jade");
  });
});

describe("useLevelBuilder", () => {
  it("initializes with a valid 5x5 default level", () => {
    const { level, validateLevel } = useLevelBuilder();
    expect(level.topology.gridWidth).toBe(5);
    expect(level.topology.gridHeight).toBe(5);
    expect(level.layout.length).toBe(25);
    expect(level.worldId).toBe("abyssal-sanctum");
    expect(validateLevel().valid).toBe(true);
  });

  it("resizes the grid and preserves coordinates within bounds", () => {
    const { level, resizeGrid } = useLevelBuilder();
    resizeGrid(6);
    expect(level.topology.gridWidth).toBe(6);
    expect(level.layout.length).toBe(36);

    resizeGrid(3);
    expect(level.topology.gridWidth).toBe(3);
    expect(level.layout.length).toBe(9);
    expect(level.start.x).toBeLessThan(3);
  });

  it("places interactive tiles, heights, runes, and goals", () => {
    const { level, selectedTool, selectedRune, applyToolToTile } = useLevelBuilder();
    const targetTile = level.layout.find((t) => t.x === 2 && t.y === 2)!;

    selectedTool.value = "door";
    applyToolToTile(targetTile);
    expect(targetTile.type).toBe("door");
    expect(targetTile.state).toBe(false);
    expect(targetTile.id).toBeTruthy();
    expect(targetTile.linkRune).toBe("circle");

    selectedTool.value = "height_up";
    applyToolToTile(targetTile);
    expect(targetTile.height).toBe(1);

    selectedRune.value = "triangle";
    selectedTool.value = "rune";
    applyToolToTile(targetTile);
    expect(targetTile.sensorRune).toBe("triangle");

    selectedTool.value = "goal";
    applyToolToTile(targetTile);
    expect(level.goals.some((g) => g.x === 2 && g.y === 2)).toBe(true);
  });

  it("prevents painting void over start tile and avoids ID collisions after delete", () => {
    const { level, selectedTool, applyToolToTile } = useLevelBuilder();
    const startTile = level.layout.find((t) => t.x === level.start.x && t.y === level.start.y)!;
    selectedTool.value = "void";
    applyToolToTile(startTile);
    expect(startTile.type).toBe("ground");

    const t1 = level.layout.find((t) => t.x === 1 && t.y === 1)!;
    const t2 = level.layout.find((t) => t.x === 1 && t.y === 2)!;
    selectedTool.value = "door";
    applyToolToTile(t1);
    applyToolToTile(t2);
    const id2 = t2.id;
    selectedTool.value = "ground";
    applyToolToTile(t1);
    selectedTool.value = "door";
    applyToolToTile(t1);
    expect(t1.id).not.toBe(id2);
  });

  it("exports and imports valid v2 level JSON", () => {
    const builder = useLevelBuilder();
    builder.setWorld("astral-observatory");
    const json = builder.exportJson();

    const second = useLevelBuilder();
    const res = second.importJson(json);
    expect(res.ok).toBe(true);
    expect(second.level.worldId).toBe("astral-observatory");
  });
});
