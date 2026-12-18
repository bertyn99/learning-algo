import type { Direction } from "#shared/schemas/level.zod";

export type CameraRotation = 0 | 1 | 2 | 3;

const DIR_ORDER: readonly Direction[] = ["N", "E", "S", "W"];

export interface RotatedCoords {
  rx: number;
  ry: number;
  rw: number;
  rh: number;
}

/**
 * Rotates logical grid coordinates (x, y) inside a (w x h) grid for a
 * clockwise isometric camera rotation (0 = 0deg, 1 = 90deg, 2 = 180deg, 3 = 270deg).
 */
export function rotateGridCoords(
  x: number,
  y: number,
  w: number,
  h: number,
  rotation: CameraRotation,
): RotatedCoords {
  switch (rotation) {
    case 0:
      return { rx: x, ry: y, rw: w, rh: h };
    case 1:
      return { rx: y, ry: w - 1 - x, rw: h, rh: w };
    case 2:
      return { rx: w - 1 - x, ry: h - 1 - y, rw: w, rh: h };
    case 3:
      return { rx: h - 1 - y, ry: x, rw: h, rh: w };
  }
}

/**
 * Rotates a cardinal direction to match the visual orientation under `rotation`.
 */
export function rotateDirection(dir: Direction, rotation: CameraRotation): Direction {
  const idx = DIR_ORDER.indexOf(dir);
  if (idx === -1 || rotation === 0) {
    return dir;
  }
  return DIR_ORDER[(idx + (4 - rotation)) % 4] ?? dir;
}

export function stepCameraRotation(current: CameraRotation, delta: 1 | -1): CameraRotation {
  return ((current + delta + 4) % 4) as CameraRotation;
}
