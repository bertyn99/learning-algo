import type {
  BlockType,
  ConditionExpr,
  NumberExpr,
  PaletteToken,
  ProgramBlock,
  SayExpr,
  Tile,
} from "../schemas/level.zod";
import type { RuneGlyph } from "../schemas/world.zod";

let blockIdCounter = 0;

function generateBlockId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().slice(0, 8);
  }
  blockIdCounter += 1;
  return `blk_${blockIdCounter}_${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Creates a normalized v2 ProgramBlock instance from a PaletteToken.
 */
export function createProgramBlock(token: PaletteToken, id?: string): ProgramBlock {
  const resolvedId = id ?? generateBlockId();

  switch (token) {
    case "MOVE":
    case "TURN_L":
    case "TURN_R":
    case "JUMP":
    case "LIGHT":
      return { id: resolvedId, type: "COMMAND", command: token };

    case "LOOP":
    case "LOOP_VAR":
      return {
        id: resolvedId,
        type: "LOOP",
        count: token === "LOOP_VAR" ? { kind: "var", slot: "A" } : { kind: "literal", value: 2 },
        children: [],
      };

    case "IF_RUNE":
      return {
        id: resolvedId,
        type: "IF_ELSE",
        condition: { kind: "on_rune", rune: "circle" },
        children: [],
      };

    case "IF_ELSE":
      return {
        id: resolvedId,
        type: "IF_ELSE",
        condition: { kind: "on_rune", rune: "circle" },
        children: [],
        elseChildren: [],
      };

    case "IF_COMPARE":
      return {
        id: resolvedId,
        type: "IF_ELSE",
        condition: {
          kind: "compare_num",
          left: { kind: "var", slot: "A" },
          op: ">=",
          right: { kind: "literal", value: 1 },
        },
        children: [],
      };

    case "IF_WORD":
      return {
        id: resolvedId,
        type: "IF_ELSE",
        condition: {
          kind: "compare_word",
          left: { kind: "var", slot: "E" },
          op: "=",
          right: { kind: "literal", value: "avance" },
        },
        children: [],
      };

    case "WHILE":
      return {
        id: resolvedId,
        type: "WHILE",
        condition: { kind: "not", expr: { kind: "on_rune", rune: "hexagon" } },
        children: [],
      };

    case "VAR_READ":
      return { id: resolvedId, type: "VAR_READ", target: "A" };

    case "VAR_SET":
      return {
        id: resolvedId,
        type: "VAR_SET",
        target: "A",
        value: { kind: "literal", value: 0 },
      };

    case "VAR_CHANGE":
      return {
        id: resolvedId,
        type: "VAR_CHANGE",
        target: "A",
        op: "add",
        delta: { kind: "literal", value: 1 },
      };

    case "VAR_DIV2":
      return { id: resolvedId, type: "VAR_DIV2", target: "A" };

    case "INPUT_ASK":
      return { id: resolvedId, type: "INPUT_ASK", target: "E" };

    case "INPUT_LISTEN":
      return { id: resolvedId, type: "INPUT_LISTEN", target: "E" };

    case "OUTPUT_SAY":
      return { id: resolvedId, type: "OUTPUT_SAY", value: { kind: "var", slot: "E" } };

    case "PROC_1":
      return { id: resolvedId, type: "PROC_CALL", proc: "P1" };

    case "PROC_1_ARG":
      return {
        id: resolvedId,
        type: "PROC_CALL",
        proc: "P1",
        arg: { kind: "literal", value: 2 },
      };

    case "BOOL_OPS":
      return {
        id: resolvedId,
        type: "IF_ELSE",
        condition: {
          kind: "and",
          left: { kind: "on_rune", rune: "triangle" },
          right: {
            kind: "compare_num",
            left: { kind: "var", slot: "A" },
            op: ">=",
            right: { kind: "literal", value: 2 },
          },
        },
        children: [],
      };
  }
}

/**
 * Recursively counts all blocks in a block tree, including children and elseChildren.
 */
export function countBlocks(blocks: readonly ProgramBlock[]): number {
  let total = 0;
  for (const block of blocks) {
    total += 1;
    if ("children" in block && block.children.length > 0) {
      total += countBlocks(block.children);
    }
    if (block.type === "IF_ELSE" && block.elseChildren && block.elseChildren.length > 0) {
      total += countBlocks(block.elseChildren);
    }
  }
  return total;
}

/**
 * Counts total blocks across main program and optional P1 subroutine.
 */
export function countProgramBlocks(
  main: readonly ProgramBlock[],
  proc1: readonly ProgramBlock[] = [],
): number {
  return countBlocks(main) + countBlocks(proc1);
}

/**
 * Recursively searches for a block by its ID across children and elseChildren.
 */
export function findBlockById(
  blocks: readonly ProgramBlock[],
  id: string,
): ProgramBlock | undefined {
  for (const block of blocks) {
    if (block.id === id) {
      return block;
    }
    if ("children" in block && block.children.length > 0) {
      const found = findBlockById(block.children, id);
      if (found) {
        return found;
      }
    }
    if (block.type === "IF_ELSE" && block.elseChildren && block.elseChildren.length > 0) {
      const foundElse = findBlockById(block.elseChildren, id);
      if (foundElse) {
        return foundElse;
      }
    }
  }
  return undefined;
}

function cloneNumberExpr(expr: NumberExpr): NumberExpr {
  return { ...expr };
}

function cloneConditionExpr(cond: ConditionExpr): ConditionExpr {
  switch (cond.kind) {
    case "on_rune":
    case "on_exit":
    case "on_lamp":
    case "front_clear":
      return { ...cond };
    case "compare_num":
      return {
        kind: "compare_num",
        left: cloneNumberExpr(cond.left),
        op: cond.op,
        right: cloneNumberExpr(cond.right),
      };
    case "compare_word":
      return {
        kind: "compare_word",
        left: { ...cond.left },
        op: cond.op,
        right: { ...cond.right },
      };
    case "not":
      return { kind: "not", expr: cloneConditionExpr(cond.expr) };
    case "and":
      return {
        kind: "and",
        left: cloneConditionExpr(cond.left),
        right: cloneConditionExpr(cond.right),
      };
    case "or":
      return {
        kind: "or",
        left: cloneConditionExpr(cond.left),
        right: cloneConditionExpr(cond.right),
      };
  }
}

function cloneSayExpr(expr: SayExpr): SayExpr {
  return { ...expr };
}

export function cloneProgramBlock(block: ProgramBlock): ProgramBlock {
  switch (block.type) {
    case "COMMAND":
      return { ...block };
    case "PROC_CALL":
      return {
        id: block.id,
        type: "PROC_CALL",
        proc: block.proc,
        ...(block.arg ? { arg: cloneNumberExpr(block.arg) } : {}),
      };
    case "LOOP":
      return {
        id: block.id,
        type: "LOOP",
        count: cloneNumberExpr(block.count),
        children: block.children.map(cloneProgramBlock),
      };
    case "WHILE":
      return {
        id: block.id,
        type: "WHILE",
        condition: cloneConditionExpr(block.condition),
        children: block.children.map(cloneProgramBlock),
      };
    case "IF_ELSE":
      return {
        id: block.id,
        type: "IF_ELSE",
        condition: cloneConditionExpr(block.condition),
        children: block.children.map(cloneProgramBlock),
        ...(block.elseChildren !== undefined
          ? { elseChildren: block.elseChildren.map(cloneProgramBlock) }
          : {}),
      };
    case "VAR_SET":
      return {
        id: block.id,
        type: "VAR_SET",
        target: block.target,
        value: cloneNumberExpr(block.value),
      };
    case "VAR_CHANGE":
      return {
        id: block.id,
        type: "VAR_CHANGE",
        target: block.target,
        op: block.op,
        delta: cloneNumberExpr(block.delta),
      };
    case "VAR_READ":
    case "VAR_DIV2":
    case "INPUT_ASK":
    case "INPUT_LISTEN":
      return { ...block };
    case "OUTPUT_SAY":
      return {
        id: block.id,
        type: "OUTPUT_SAY",
        value: cloneSayExpr(block.value),
      };
  }
}

/**
 * Returns a new block tree with the matching block ID removed without mutating the input.
 */
export function removeBlockById(blocks: readonly ProgramBlock[], id: string): ProgramBlock[] {
  const result: ProgramBlock[] = [];
  for (const block of blocks) {
    if (block.id === id) {
      continue;
    }
    if (block.type === "LOOP") {
      result.push({
        id: block.id,
        type: "LOOP",
        count: cloneNumberExpr(block.count),
        children: removeBlockById(block.children, id),
      });
    } else if (block.type === "WHILE") {
      result.push({
        id: block.id,
        type: "WHILE",
        condition: cloneConditionExpr(block.condition),
        children: removeBlockById(block.children, id),
      });
    } else if (block.type === "IF_ELSE") {
      result.push({
        id: block.id,
        type: "IF_ELSE",
        condition: cloneConditionExpr(block.condition),
        children: removeBlockById(block.children, id),
        ...(block.elseChildren !== undefined
          ? { elseChildren: removeBlockById(block.elseChildren, id) }
          : {}),
      });
    } else {
      result.push(cloneProgramBlock(block));
    }
  }
  return result;
}

/**
 * Resolves the effective sensor rune on a tile.
 * Intentionally ignores `tile.linkRune` so visual portal links never spoof sensor checks.
 */
export function normalizeSensorRune(
  tile: Pick<Tile, "sensorRune" | "linkRune"> | undefined,
): RuneGlyph | undefined {
  return tile?.sensorRune;
}

/**
 * Collects unique block types used across main and proc1 programs.
 */
export function collectUsedBlockTypes(
  main: readonly ProgramBlock[],
  proc1: readonly ProgramBlock[] = [],
): BlockType[] {
  const seen = new Set<BlockType>();

  const visit = (blocks: readonly ProgramBlock[]): void => {
    for (const block of blocks) {
      seen.add(block.type);
      if ("children" in block && block.children.length > 0) {
        visit(block.children);
      }
      if (block.type === "IF_ELSE" && block.elseChildren && block.elseChildren.length > 0) {
        visit(block.elseChildren);
      }
    }
  };

  visit(main);
  visit(proc1);
  return Array.from(seen);
}

/**
 * Inserts a new block into the container block matching `containerId` (LOOP, WHILE, or IF_ELSE)
 * without mutating the input array.
 */
export function insertBlockIntoContainer(
  blocks: readonly ProgramBlock[],
  containerId: string,
  newBlock: ProgramBlock,
  branch: "then" | "else" = "then",
): { blocks: ProgramBlock[]; inserted: boolean } {
  let inserted = false;

  const visit = (items: readonly ProgramBlock[]): ProgramBlock[] => {
    return items.map((block) => {
      if (
        !inserted &&
        block.id === containerId &&
        (block.type === "LOOP" || block.type === "WHILE" || block.type === "IF_ELSE")
      ) {
        inserted = true;
        const cloned = cloneProgramBlock(block);
        if (cloned.type === "IF_ELSE" && branch === "else") {
          const nextElse = (cloned.elseChildren ?? []).map(cloneProgramBlock);
          nextElse.push(cloneProgramBlock(newBlock));
          return {
            ...cloned,
            elseChildren: nextElse,
          };
        }
        if ("children" in cloned) {
          const nextChildren = cloned.children.map(cloneProgramBlock);
          nextChildren.push(cloneProgramBlock(newBlock));
          return {
            ...cloned,
            children: nextChildren,
          };
        }
      }

      if (block.type === "LOOP") {
        return {
          id: block.id,
          type: "LOOP",
          count: cloneNumberExpr(block.count),
          children: visit(block.children),
        };
      }

      if (block.type === "WHILE") {
        return {
          id: block.id,
          type: "WHILE",
          condition: cloneConditionExpr(block.condition),
          children: visit(block.children),
        };
      }

      if (block.type === "IF_ELSE") {
        return {
          id: block.id,
          type: "IF_ELSE",
          condition: cloneConditionExpr(block.condition),
          children: visit(block.children),
          ...(block.elseChildren !== undefined ? { elseChildren: visit(block.elseChildren) } : {}),
        };
      }

      return cloneProgramBlock(block);
    });
  };

  return {
    blocks: visit(blocks),
    inserted,
  };
}

/**
 * Returns a new block tree where the block matching `id` is transformed by `updater`,
 * without mutating the input array.
 */
export function updateBlockById(
  blocks: readonly ProgramBlock[],
  id: string,
  updater: (block: ProgramBlock) => ProgramBlock,
): ProgramBlock[] {
  return blocks.map((block) => {
    let current: ProgramBlock;
    if (block.type === "LOOP") {
      current = {
        id: block.id,
        type: "LOOP",
        count: cloneNumberExpr(block.count),
        children: updateBlockById(block.children, id, updater),
      };
    } else if (block.type === "WHILE") {
      current = {
        id: block.id,
        type: "WHILE",
        condition: cloneConditionExpr(block.condition),
        children: updateBlockById(block.children, id, updater),
      };
    } else if (block.type === "IF_ELSE") {
      current = {
        id: block.id,
        type: "IF_ELSE",
        condition: cloneConditionExpr(block.condition),
        children: updateBlockById(block.children, id, updater),
        ...(block.elseChildren !== undefined
          ? { elseChildren: updateBlockById(block.elseChildren, id, updater) }
          : {}),
      };
    } else {
      current = cloneProgramBlock(block);
    }

    if (block.id === id) {
      return cloneProgramBlock(updater(current));
    }
    return current;
  });
}

/**
 * Returns true if `proc1` unconditionally recurses via `PROC_CALL` on every path
 * (including an `IF_ELSE` where both `then` and `else` unconditionally recurse).
 */
export function hasDirectRecursionWithoutGuard(proc1: readonly ProgramBlock[]): boolean {
  const unconditionallyCallsP1 = (blocks: readonly ProgramBlock[]): boolean => {
    for (const block of blocks) {
      if (block.type === "PROC_CALL") {
        return true;
      }
      if (block.type === "IF_ELSE") {
        if (
          block.elseChildren &&
          block.elseChildren.length > 0 &&
          unconditionallyCallsP1(block.children) &&
          unconditionallyCallsP1(block.elseChildren)
        ) {
          return true;
        }
        continue;
      }
      if (block.type === "LOOP") {
        if (block.count.kind === "literal" && block.count.value > 0) {
          if (unconditionallyCallsP1(block.children)) {
            return true;
          }
        }
      }
    }
    return false;
  };

  return unconditionallyCallsP1(proc1);
}
