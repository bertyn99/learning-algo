import { describe, expect, it } from "vitest";
import { rotateDirection, rotateGridCoords, stepCameraRotation } from "#shared/engine/isoCamera";

describe("isoCamera", () => {
  it("rotates grid coordinates across all 4 angles and preserves bounds", () => {
    // 4x3 grid, corner (0, 0) and opposite corner (3, 2)
    expect(rotateGridCoords(0, 0, 4, 3, 0)).toEqual({ rx: 0, ry: 0, rw: 4, rh: 3 });
    expect(rotateGridCoords(3, 2, 4, 3, 0)).toEqual({ rx: 3, ry: 2, rw: 4, rh: 3 });

    expect(rotateGridCoords(0, 0, 4, 3, 1)).toEqual({ rx: 0, ry: 3, rw: 3, rh: 4 });
    expect(rotateGridCoords(3, 2, 4, 3, 1)).toEqual({ rx: 2, ry: 0, rw: 3, rh: 4 });

    expect(rotateGridCoords(0, 0, 4, 3, 2)).toEqual({ rx: 3, ry: 2, rw: 4, rh: 3 });
    expect(rotateGridCoords(3, 2, 4, 3, 2)).toEqual({ rx: 0, ry: 0, rw: 4, rh: 3 });

    expect(rotateGridCoords(0, 0, 4, 3, 3)).toEqual({ rx: 2, ry: 0, rw: 3, rh: 4 });
    expect(rotateGridCoords(3, 2, 4, 3, 3)).toEqual({ rx: 0, ry: 3, rw: 3, rh: 4 });
  });

  it("rotates cardinal directions consistently with camera rotation", () => {
    expect(rotateDirection("N", 0)).toBe("N");
    expect(rotateDirection("N", 1)).toBe("W");
    expect(rotateDirection("E", 1)).toBe("N");
    expect(rotateDirection("N", 2)).toBe("S");
    expect(rotateDirection("E", 2)).toBe("W");
    expect(rotateDirection("N", 3)).toBe("E");
  });

  it("steps camera rotation modulo 4", () => {
    expect(stepCameraRotation(0, 1)).toBe(1);
    expect(stepCameraRotation(3, 1)).toBe(0);
    expect(stepCameraRotation(0, -1)).toBe(3);
  });
});
