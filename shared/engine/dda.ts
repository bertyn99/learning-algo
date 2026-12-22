import type { Level } from "../schemas/level.zod";

export interface DdaPolicy {
  /** Consecutive Oracle failures before auto-opening the Step Debugger */
  debuggerThreshold: number;
  /** Consecutive Oracle failures before pulsing sensor rune / veiled tile hints */
  highlightGlyphThreshold: number;
  /** Consecutive Oracle failures before surfacing progressive text hints */
  revealHintThreshold: number;
  /** Consecutive Oracle failures before revealing a hidden Black-Box objective (null if never hidden) */
  unveilDescriptionThreshold: number | null;
}

/**
 * Resolves the progressive scaffolding (Gentle DDA) policy for a level.
 * Black-Box challenges open the debugger first (2 fails), then reveal hints (3 fails)
 * and lift the objective veil (4 fails) so deduction stays rewarding without deadlocks.
 */
export function getDdaPolicy(level: Pick<Level, "blackBox"> | undefined): DdaPolicy {
  if (level?.blackBox) {
    return {
      debuggerThreshold: 2,
      highlightGlyphThreshold: 3,
      revealHintThreshold: 3,
      unveilDescriptionThreshold: level.blackBox.hideDescription ? 4 : null,
    };
  }
  return {
    debuggerThreshold: 2,
    highlightGlyphThreshold: 2,
    revealHintThreshold: 2,
    unveilDescriptionThreshold: null,
  };
}
