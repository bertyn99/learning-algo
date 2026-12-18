import type { ProgramBlock } from "../schemas/level.zod";
import { cloneProgramBlock } from "./ast";

export const MAX_HISTORY = 100;

export interface ProgramSnapshot {
  program: ProgramBlock[];
  proc1: ProgramBlock[];
}

function canonicalizeBlock(block: ProgramBlock): Record<string, unknown> {
  const canonical: Record<string, unknown> = {
    id: block.id,
    type: block.type,
  };
  if (block.command !== undefined) {
    canonical.command = block.command;
  }
  if (block.iterations !== undefined) {
    canonical.iterations = block.iterations;
  }
  if (block.conditionRune !== undefined) {
    canonical.conditionRune = block.conditionRune;
  }
  if (block.conditionColor !== undefined) {
    canonical.conditionColor = block.conditionColor;
  }
  if (block.children !== undefined) {
    canonical.children = block.children.map(canonicalizeBlock);
  }
  return canonical;
}

/**
 * Deep-clones a program snapshot so external mutations or reactive proxies cannot corrupt history.
 */
export function cloneProgramSnapshot(snapshot: ProgramSnapshot): ProgramSnapshot {
  return {
    program: snapshot.program.map(cloneProgramBlock),
    proc1: snapshot.proc1.map(cloneProgramBlock),
  };
}

/**
 * Computes a deterministic canonical FNV-1a 32-bit hex + length hash over `{ program, proc1 }`.
 */
export function hashProgramSnapshot(snapshot: ProgramSnapshot): string {
  const payload = JSON.stringify({
    program: snapshot.program.map(canonicalizeBlock),
    proc1: snapshot.proc1.map(canonicalizeBlock),
  });

  let hash = 0x811c9dc5;
  for (let i = 0; i < payload.length; i += 1) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }

  return `${(hash >>> 0).toString(16).padStart(8, "0")}:${payload.length}`;
}

/**
 * Bounded Undo/Redo history stack for program snapshots.
 */
export class ProgramHistory {
  private entries: ProgramSnapshot[] = [];
  private hashes: string[] = [];
  private index = 0;
  private readonly maxEntries: number;

  constructor(initial?: ProgramSnapshot, maxEntries: number = MAX_HISTORY) {
    this.maxEntries = Math.max(1, Math.floor(maxEntries));
    this.reset(initial);
  }

  get canUndo(): boolean {
    return this.index > 0;
  }

  get canRedo(): boolean {
    return this.index < this.entries.length - 1;
  }

  get size(): number {
    return this.entries.length;
  }

  get current(): ProgramSnapshot {
    const entry = this.entries[this.index];
    return cloneProgramSnapshot(entry ?? { program: [], proc1: [] });
  }

  push(snapshot: ProgramSnapshot): boolean {
    const cloned = cloneProgramSnapshot(snapshot);
    const nextHash = hashProgramSnapshot(cloned);
    if (this.hashes[this.index] === nextHash) {
      return false;
    }

    if (this.index < this.entries.length - 1) {
      this.entries.splice(this.index + 1);
      this.hashes.splice(this.index + 1);
    }

    this.entries.push(cloned);
    this.hashes.push(nextHash);

    while (this.entries.length > this.maxEntries) {
      this.entries.shift();
      this.hashes.shift();
    }

    this.index = this.entries.length - 1;
    return true;
  }

  /**
   * Discards the current snapshot (e.g., an over-limit rejected drag) without pushing to redo.
   */
  discardCurrent(): ProgramSnapshot | null {
    if (!this.canUndo) {
      return null;
    }
    this.entries.splice(this.index, 1);
    this.hashes.splice(this.index, 1);
    this.index = Math.max(0, this.index - 1);
    const entry = this.entries[this.index];
    return entry ? cloneProgramSnapshot(entry) : null;
  }

  undo(): ProgramSnapshot | null {
    if (!this.canUndo) {
      return null;
    }

    this.index -= 1;
    const entry = this.entries[this.index];
    return entry ? cloneProgramSnapshot(entry) : null;
  }

  redo(): ProgramSnapshot | null {
    if (!this.canRedo) {
      return null;
    }

    this.index += 1;
    const entry = this.entries[this.index];
    return entry ? cloneProgramSnapshot(entry) : null;
  }

  reset(initial?: ProgramSnapshot): void {
    const base = cloneProgramSnapshot(initial ?? { program: [], proc1: [] });
    this.entries = [base];
    this.hashes = [hashProgramSnapshot(base)];
    this.index = 0;
  }
}
