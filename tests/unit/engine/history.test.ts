import type { ProgramBlock } from "#shared/schemas/level.zod";
import { describe, expect, it } from "vitest";
import {
  createProgramBlock,
  hasDirectRecursionWithoutGuard,
  insertBlockIntoContainer,
  removeBlockById,
  updateBlockById,
} from "#shared/engine/ast";
import {
  cloneProgramSnapshot,
  hashProgramSnapshot,
  MAX_HISTORY,
  ProgramHistory,
} from "#shared/engine/history";

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function collectContainerIds(blocks: readonly ProgramBlock[]): string[] {
  const ids: string[] = [];
  for (const block of blocks) {
    if (block.type === "LOOP" || block.type === "IF_ELSE" || block.type === "WHILE") {
      ids.push(block.id);
      if (block.children.length > 0) {
        ids.push(...collectContainerIds(block.children));
      }
    }
  }
  return ids;
}

function collectAllIds(blocks: readonly ProgramBlock[]): string[] {
  const ids: string[] = [];
  for (const block of blocks) {
    ids.push(block.id);
    if (block.type === "LOOP" || block.type === "IF_ELSE" || block.type === "WHILE") {
      if (block.children.length > 0) {
        ids.push(...collectAllIds(block.children));
      }
    }
  }
  return ids;
}

describe("programHistory & AST helpers", () => {
  it("maintains exact hash parity across 1,000 random mutations on full undo and redo", () => {
    const rng = createSeededRng(0xcafebabe);
    const entries = [
      "MOVE",
      "TURN_L",
      "TURN_R",
      "JUMP",
      "LIGHT",
      "PROC_1",
      "LOOP",
      "IF_RUNE",
    ] as const;
    const primitiveCommands = ["MOVE", "TURN_L", "TURN_R", "JUMP", "LIGHT"] as const;
    const runes = ["circle", "triangle", "diamond", "hexagon"] as const;

    const history = new ProgramHistory({ program: [], proc1: [] }, 1200);
    const expectedHashes: string[] = [hashProgramSnapshot(history.current)];
    let state = history.current;
    let nextId = 1;

    for (let step = 0; step < 1000; step += 1) {
      const targetKey = rng() < 0.7 ? "program" : "proc1";
      const targetList = targetKey === "program" ? state.program : state.proc1;
      const op = rng();

      let nextList: ProgramBlock[];
      if (op < 0.55 || targetList.length === 0) {
        const entry = entries[Math.floor(rng() * entries.length)]!;
        const newBlock = createProgramBlock(entry, `b_${nextId++}`);
        const containers = collectContainerIds(targetList);
        if (containers.length > 0 && rng() < 0.4) {
          const containerId = containers[Math.floor(rng() * containers.length)]!;
          nextList = insertBlockIntoContainer(targetList, containerId, newBlock).blocks;
        } else {
          nextList = [...targetList, newBlock];
        }
      } else if (op < 0.8) {
        const allIds = collectAllIds(targetList);
        const idToUpdate = allIds[Math.floor(rng() * allIds.length)]!;
        nextList = updateBlockById(targetList, idToUpdate, (block) => {
          if (block.type === "LOOP") {
            const cur = block.count.kind === "literal" ? block.count.value : 2;
            return { ...block, count: { kind: "literal", value: (cur % 5) + 1 } };
          }
          if (block.type === "IF_ELSE") {
            return {
              ...block,
              condition: { kind: "on_rune", rune: runes[Math.floor(rng() * runes.length)]! },
            };
          }
          if (block.type === "COMMAND") {
            return {
              ...block,
              command: primitiveCommands[Math.floor(rng() * primitiveCommands.length)]!,
            };
          }
          return block;
        });
      } else {
        const allIds = collectAllIds(targetList);
        const idToRemove = allIds[Math.floor(rng() * allIds.length)]!;
        nextList = removeBlockById(targetList, idToRemove);
      }

      const candidate = cloneProgramSnapshot({
        program: targetKey === "program" ? nextList : state.program,
        proc1: targetKey === "proc1" ? nextList : state.proc1,
      });

      const pushed = history.push(candidate);
      if (pushed) {
        state = candidate;
        expectedHashes.push(hashProgramSnapshot(candidate));
      }
    }

    expect(expectedHashes.length).toBeGreaterThan(850);
    expect(history.size).toBe(expectedHashes.length);

    for (let i = expectedHashes.length - 2; i >= 0; i -= 1) {
      const undone = history.undo();
      expect(undone).not.toBeNull();
      expect(hashProgramSnapshot(undone!)).toBe(expectedHashes[i]);
    }
    expect(history.canUndo).toBe(false);
    expect(history.undo()).toBeNull();

    for (let i = 1; i < expectedHashes.length; i += 1) {
      const redone = history.redo();
      expect(redone).not.toBeNull();
      expect(hashProgramSnapshot(redone!)).toBe(expectedHashes[i]);
    }
    expect(history.canRedo).toBe(false);
    expect(history.redo()).toBeNull();
  });

  it("ignores duplicate snapshots, truncates redo branch on new push, and caps at MAX_HISTORY", () => {
    const history = new ProgramHistory();
    const snap1 = { program: [createProgramBlock("MOVE", "m1")], proc1: [] };
    const snap2 = {
      program: [createProgramBlock("MOVE", "m1"), createProgramBlock("LIGHT", "l1")],
      proc1: [],
    };
    const snap3 = {
      program: [createProgramBlock("MOVE", "m1"), createProgramBlock("JUMP", "j1")],
      proc1: [],
    };

    expect(history.push({ program: [], proc1: [] })).toBe(false);
    expect(history.push(snap1)).toBe(true);
    expect(history.push(cloneProgramSnapshot(snap1))).toBe(false);
    expect(history.push(snap2)).toBe(true);

    expect(history.undo()).toEqual(snap1);
    expect(history.canRedo).toBe(true);

    expect(history.push(snap3)).toBe(true);
    expect(history.canRedo).toBe(false);
    expect(history.redo()).toBeNull();
    expect(history.size).toBe(3);

    const bounded = new ProgramHistory();
    for (let i = 1; i <= MAX_HISTORY + 25; i += 1) {
      bounded.push({ program: [createProgramBlock("MOVE", `blk_${i}`)], proc1: [] });
    }
    expect(bounded.size).toBe(MAX_HISTORY);

    const mutable = { program: [createProgramBlock("MOVE", "iso1")], proc1: [] };
    bounded.push(mutable);
    if (mutable.program[0]?.type === "COMMAND") {
      mutable.program[0].command = "JUMP";
    }
    const stored = bounded.current.program[0];
    expect(stored?.type === "COMMAND" ? stored.command : null).toBe("MOVE");

    const currentCopy = bounded.current;
    currentCopy.program.push(createProgramBlock("LIGHT", "iso2"));
    expect(bounded.current.program.length).toBe(1);

    bounded.reset({ program: [], proc1: [] });
    expect(bounded.size).toBe(1);
    expect(bounded.canUndo).toBe(false);
    expect(bounded.canRedo).toBe(false);
  });

  it("inserts into nested containers and updates blocks immutably via AST helpers", () => {
    const loop = createProgramBlock("LOOP", "loop_1");
    const innerIf = createProgramBlock("IF_RUNE", "if_1");
    if (loop.type !== "LOOP") throw new Error("Expected LOOP");
    const tree: ProgramBlock[] = [{ ...loop, children: [innerIf] }];

    const insertRes = insertBlockIntoContainer(
      tree,
      "if_1",
      createProgramBlock("LIGHT", "light_1"),
    );
    expect(insertRes.inserted).toBe(true);
    const insertedLoop = insertRes.blocks[0];
    if (insertedLoop?.type === "LOOP" && insertedLoop.children[0]?.type === "IF_ELSE") {
      expect(insertedLoop.children[0].children.map((b) => b.id)).toEqual(["light_1"]);
    }
    const origLoop = tree[0];
    if (origLoop?.type === "LOOP" && origLoop.children[0]?.type === "IF_ELSE") {
      expect(origLoop.children[0].children).toEqual([]);
    }

    const missRes = insertBlockIntoContainer(
      tree,
      "missing_id",
      createProgramBlock("MOVE", "m_miss"),
    );
    expect(missRes.inserted).toBe(false);

    const updated = updateBlockById(insertRes.blocks, "loop_1", (block) =>
      block.type === "LOOP" ? { ...block, count: { kind: "literal", value: 5 } } : block,
    );
    expect(
      updated[0]?.type === "LOOP" && updated[0].count.kind === "literal" && updated[0].count.value,
    ).toBe(5);
    expect(
      insertRes.blocks[0]?.type === "LOOP" &&
        insertRes.blocks[0].count.kind === "literal" &&
        insertRes.blocks[0].count.value,
    ).toBe(2);
  });

  it("detects direct recursion without IF guard in proc1", () => {
    expect(hasDirectRecursionWithoutGuard([])).toBe(false);
    expect(hasDirectRecursionWithoutGuard([createProgramBlock("MOVE", "m1")])).toBe(false);

    expect(
      hasDirectRecursionWithoutGuard([
        createProgramBlock("MOVE", "m1"),
        createProgramBlock("PROC_1", "p1_call"),
      ]),
    ).toBe(true);

    const loopBase = createProgramBlock("LOOP", "loop1");
    if (loopBase.type !== "LOOP") throw new Error("Expected LOOP");
    const loopWithP1: ProgramBlock = {
      ...loopBase,
      children: [createProgramBlock("PROC_1", "p1_in_loop")],
    };
    expect(hasDirectRecursionWithoutGuard([loopWithP1])).toBe(true);

    const ifBase = createProgramBlock("IF_RUNE", "if1");
    if (ifBase.type !== "IF_ELSE") throw new Error("Expected IF_ELSE");
    const guarded: ProgramBlock = {
      ...ifBase,
      children: [createProgramBlock("PROC_1", "p1_guarded")],
    };
    expect(hasDirectRecursionWithoutGuard([guarded])).toBe(false);
    expect(hasDirectRecursionWithoutGuard([guarded, createProgramBlock("PROC_1", "p1_tail")])).toBe(
      true,
    );

    const discardHist = new ProgramHistory();
    discardHist.push({ program: [createProgramBlock("MOVE", "ok_1")], proc1: [] });
    discardHist.push({
      program: [createProgramBlock("MOVE", "ok_1"), createProgramBlock("MOVE", "over_2")],
      proc1: [],
    });
    const reverted = discardHist.discardCurrent();
    expect(reverted?.program.map((b) => b.id)).toEqual(["ok_1"]);
    expect(discardHist.canRedo).toBe(false);
  });
});
