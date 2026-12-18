import type {
  ConditionExpr,
  NumberExpr,
  ProgramBlock,
  SayExpr,
  WordExpr,
} from "../schemas/level.zod";
import { cloneProgramBlock } from "./ast";

export const MAX_HISTORY = 100;

export interface ProgramSnapshot {
  program: ProgramBlock[];
  proc1: ProgramBlock[];
}

function canonicalizeNumberExpr(expr: NumberExpr): Record<string, unknown> {
  switch (expr.kind) {
    case "literal":
      return { kind: expr.kind, value: expr.value };
    case "var":
      return { kind: expr.kind, slot: expr.slot };
    case "param":
      return { kind: expr.kind };
  }
}

function canonicalizeWordExpr(expr: WordExpr): Record<string, unknown> {
  switch (expr.kind) {
    case "literal":
      return { kind: expr.kind, value: expr.value };
    case "var":
      return { kind: expr.kind, slot: expr.slot };
  }
}

function canonicalizeSayExpr(expr: SayExpr): Record<string, unknown> {
  switch (expr.kind) {
    case "literal_num":
    case "literal_word":
      return { kind: expr.kind, value: expr.value };
    case "var":
      return { kind: expr.kind, slot: expr.slot };
    case "param":
      return { kind: expr.kind };
  }
}

function canonicalizeCondition(cond: ConditionExpr): Record<string, unknown> {
  switch (cond.kind) {
    case "on_rune":
      return { kind: cond.kind, rune: cond.rune };
    case "on_exit":
    case "front_clear":
      return { kind: cond.kind };
    case "on_lamp":
      return { kind: cond.kind, state: cond.state };
    case "compare_num":
      return {
        kind: cond.kind,
        left: canonicalizeNumberExpr(cond.left),
        op: cond.op,
        right: canonicalizeNumberExpr(cond.right),
      };
    case "compare_word":
      return {
        kind: cond.kind,
        left: canonicalizeWordExpr(cond.left),
        op: cond.op,
        right: canonicalizeWordExpr(cond.right),
      };
    case "not":
      return { kind: cond.kind, expr: canonicalizeCondition(cond.expr) };
    case "and":
    case "or":
      return {
        kind: cond.kind,
        left: canonicalizeCondition(cond.left),
        right: canonicalizeCondition(cond.right),
      };
  }
}

function canonicalizeBlock(block: ProgramBlock): Record<string, unknown> {
  switch (block.type) {
    case "COMMAND":
      return { id: block.id, type: block.type, command: block.command };
    case "PROC_CALL":
      return {
        id: block.id,
        type: block.type,
        proc: block.proc,
        ...(block.arg ? { arg: canonicalizeNumberExpr(block.arg) } : {}),
      };
    case "LOOP":
      return {
        id: block.id,
        type: block.type,
        count: canonicalizeNumberExpr(block.count),
        children: block.children.map(canonicalizeBlock),
      };
    case "WHILE":
      return {
        id: block.id,
        type: block.type,
        condition: canonicalizeCondition(block.condition),
        children: block.children.map(canonicalizeBlock),
      };
    case "IF_ELSE":
      return {
        id: block.id,
        type: block.type,
        condition: canonicalizeCondition(block.condition),
        children: block.children.map(canonicalizeBlock),
        ...(block.elseChildren !== undefined
          ? { elseChildren: block.elseChildren.map(canonicalizeBlock) }
          : {}),
      };
    case "VAR_SET":
      return {
        id: block.id,
        type: block.type,
        target: block.target,
        value: canonicalizeNumberExpr(block.value),
      };
    case "VAR_CHANGE":
      return {
        id: block.id,
        type: block.type,
        target: block.target,
        op: block.op,
        delta: canonicalizeNumberExpr(block.delta),
      };
    case "VAR_READ":
    case "VAR_DIV2":
    case "INPUT_ASK":
    case "INPUT_LISTEN":
      return { id: block.id, type: block.type, target: block.target };
    case "OUTPUT_SAY":
      return { id: block.id, type: block.type, value: canonicalizeSayExpr(block.value) };
  }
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
