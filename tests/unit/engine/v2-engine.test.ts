import { createPinia, setActivePinia } from "pinia";
import { describe, expect, it, vi } from "vitest";
import {
  collectUsedBlockTypes,
  countProgramBlocks,
  createProgramBlock,
  hasDirectRecursionWithoutGuard,
  insertBlockIntoContainer,
  removeBlockById,
} from "../../../shared/engine/ast";
import { generateCode } from "../../../shared/engine/codegen";
import { ProgramHistory } from "../../../shared/engine/history";
import { normalizeInputForSpec, normalizeSpokenWord } from "../../../shared/engine/phonetic";
import { evaluateScore } from "../../../shared/engine/scoring";
import { validateTwoFloorVisibility } from "../../../shared/engine/tiles";
import { runOracleSuite, runProgram } from "../../../shared/engine/vm";
import type { Level, ProgramBlock } from "../../../shared/schemas/level.zod";
import { LevelSchema } from "../../../shared/schemas/level.zod";
import { migrateProgress } from "../../../shared/schemas/progress.zod";
import { useExecution } from "../../../app/composables/game/useExecution";
import { useVoiceOutput } from "../../../app/composables/useVoiceOutput";
import { useGameStore } from "../../../app/stores/game";

function makeBaseLevel(overrides: Partial<Level> = {}): Level {
  return LevelSchema.parse({
    schemaVersion: 2,
    id: 1,
    code: "1.1",
    title: { fr: "Test", en: "Test" },
    description: { fr: "Desc", en: "Desc" },
    worldId: "abyssal-sanctum",
    topology: {
      archetype: "lanes",
      lanes: 1,
      floors: 1,
      gridWidth: 5,
      gridHeight: 1,
    },
    layout: [
      { x: 0, y: 0, floor: 0, type: "ground", height: 0 },
      { x: 1, y: 0, floor: 0, type: "ground", height: 0 },
      { x: 2, y: 0, floor: 0, type: "ground", height: 0 },
      { x: 3, y: 0, floor: 0, type: "ground", height: 0 },
      { x: 4, y: 0, floor: 0, type: "ground", height: 0 },
    ],
    start: { x: 0, y: 0, floor: 0, dir: "E" },
    goals: [{ id: "g1", x: 2, y: 0, floor: 0 }],
    winCondition: { mode: "all_lit" },
    availableBlocks: ["MOVE", "LIGHT"],
    maxCommands: 10,
    ...overrides,
  });
}

describe("Algorune v2 Engine", () => {
  it("supports 2-floor JUMP transitions and validates visibility invariants", () => {
    const level = makeBaseLevel({
      topology: { archetype: "multi-floor", floors: 2, gridWidth: 3, gridHeight: 1 },
      layout: [
        { x: 0, y: 0, floor: 0, type: "ground", height: 0 },
        { x: 1, y: 0, floor: 0, type: "ground", height: 1 },
        { x: 2, y: 0, floor: 1, type: "ground", height: 2 },
        { x: 2, y: 0, floor: 0, type: "ground", height: 0 },
      ],
      goals: [{ id: "g1", x: 2, y: 0, floor: 1 }],
    });

    // Unmarked floor 1 over walkable floor 0 triggers visibility issue
    expect(validateTwoFloorVisibility(level)).toEqual([
      { x: 2, y: 0, reason: "OCCLUDED_WALKABLE_FLOOR0" },
      { x: 2, y: 0, reason: "AMBIGUOUS_STAIR_OVERLAP" },
    ]);

    const main: ProgramBlock[] = [
      { id: "1", type: "COMMAND", command: "JUMP" },
      { id: "2", type: "COMMAND", command: "JUMP" },
      { id: "3", type: "COMMAND", command: "LIGHT" },
    ];
    const res = runProgram(level, main);
    expect(res.status).toBe("WIN");
    expect(res.finalState.robot.floor).toBe(1);
    expect(res.finalState.robot.x).toBe(2);
  });

  it("supports Eclipse Lamps (toggle + exact_state)", () => {
    const level = makeBaseLevel({
      lightMode: "toggle",
      goals: [
        { id: "g1", x: 1, y: 0, floor: 0, initialLit: true, targetLit: false },
        { id: "g2", x: 2, y: 0, floor: 0, initialLit: false, targetLit: true },
      ],
      winCondition: { mode: "exact_state" },
    });

    const main: ProgramBlock[] = [
      { id: "1", type: "COMMAND", command: "MOVE" },
      { id: "2", type: "COMMAND", command: "LIGHT" }, // extinguishes g1
      { id: "3", type: "COMMAND", command: "MOVE" },
      { id: "4", type: "COMMAND", command: "LIGHT" }, // ignites g2
    ];
    const res = runProgram(level, main);
    expect(res.status).toBe("WIN");
    expect(res.finalState.litLampIds).toEqual(["g2"]);
  });

  it("blocks threshold_gate SET [A]=999 forge when matchShards is true", () => {
    const level = makeBaseLevel({
      layout: [
        { x: 0, y: 0, floor: 0, type: "ground", height: 0 },
        { x: 1, y: 0, floor: 0, type: "shard", height: 0, id: "s1" },
        {
          x: 2,
          y: 0,
          floor: 0,
          type: "threshold_gate",
          height: 0,
          threshold: { slot: "A", minVar: 2, minShards: 2, matchShards: true },
        },
        { x: 3, y: 0, floor: 0, type: "exit", height: 0 },
      ],
      goals: [],
      winCondition: { mode: "reach_exit" },
    });

    const forged: ProgramBlock[] = [
      { id: "1", type: "COMMAND", command: "MOVE" },
      { id: "2", type: "VAR_SET", target: "A", value: { kind: "literal", value: 999 } },
      { id: "3", type: "COMMAND", command: "MOVE" },
    ];
    const res = runProgram(level, forged);
    expect(res.status).toBe("FAIL");
    expect(res.failReason).toBe("INVALID_MOVE");
  });

  it("supports Pure Input-Tape Replay and rejects whisper_gate brute-force spam", () => {
    const level = makeBaseLevel({
      layout: [
        { x: 0, y: 0, floor: 0, type: "echo_monolith", height: 0 },
        {
          x: 1,
          y: 0,
          floor: 0,
          type: "whisper_gate",
          height: 0,
          id: "wg1",
          strictGate: true,
          whisperTarget: { kind: "input", index: 0 },
        },
        { x: 2, y: 0, floor: 0, type: "exit", height: 0 },
      ],
      goals: [],
      winCondition: {
        mode: "whisper_speech",
        target: { kind: "input", index: 0 },
        gateId: "wg1",
      },
      inputSpecs: [
        {
          kind: "choice",
          options: [
            { value: "open", label: "open" },
            { value: "lumière", label: "lumière" },
          ],
          prompt: { fr: "Mot ?", en: "Word?" },
        },
      ],
      oracleCases: [
        { id: "c1", label: "open", inputTape: ["open"] },
        { id: "c2", label: "lumière", inputTape: ["lumière"] },
      ],
    });

    const program: ProgramBlock[] = [
      { id: "1", type: "INPUT_ASK", target: "E" },
      { id: "2", type: "OUTPUT_SAY", value: { kind: "var", slot: "E" } },
    ];

    // Live run pauses at prompt
    const waitRes = runProgram(level, program, []);
    expect(waitRes.status).toBe("WAITING_FOR_INPUT");
    if (waitRes.status === "WAITING_FOR_INPUT") {
      expect(waitRes.prompt.tapeIndex).toBe(0);
      expect(waitRes.promptFrameIndex).toBe(0);
    }

    // Replaying with input tape succeeds
    const winRes = runProgram(level, program, [], ["open"]);
    expect(winRes.status).toBe("WIN");

    // Oracle suite passes
    const oracle = runOracleSuite(level, program, []);
    expect(oracle.passed).toBe(true);

    // Brute-force spam fails immediately on strictGate
    const spam: ProgramBlock[] = [
      { id: "1", type: "OUTPUT_SAY", value: { kind: "literal_word", value: "open" } },
      { id: "2", type: "OUTPUT_SAY", value: { kind: "literal_word", value: "lumière" } },
    ];
    const spamOracle = runOracleSuite(level, spam, []);
    expect(spamOracle.passed).toBe(false);
    expect(spamOracle.failedCase?.result.status).toBe("FAIL");
  });

  it("solves M2 Binary Vault in True O(log n) (<= 4 probes) with VAR_DIV2 & VAR_CHANGE(sub)", () => {
    const level = makeBaseLevel({
      layout: [
        {
          x: 0,
          y: 0,
          floor: 0,
          type: "echo_monolith",
          height: 0,
          id: "probe",
          probeMode: true,
        },
      ],
      goals: [],
      winCondition: {
        mode: "whisper_speech",
        target: { kind: "oracle_expected" },
        gateId: "probe",
      },
      oracleCases: [
        { id: "t1", label: "T=1", expectedSpeech: 1, n: 15 },
        { id: "t6", label: "T=6", expectedSpeech: 6, n: 15 },
        { id: "t11", label: "T=11", expectedSpeech: 11, n: 15 },
        { id: "t15", label: "T=15", expectedSpeech: 15, n: 15 },
      ],
      sealRules: [
        {
          kind: "swift",
          bigOBadge: "O(log n)",
          maxStepsByOracleCase: { t1: 4, t6: 4, t11: 4, t15: 4 },
          tooltip: "O(log n)",
        },
      ],
    });

    const binarySearch: ProgramBlock[] = [
      { id: "1", type: "VAR_SET", target: "A", value: { kind: "literal", value: 8 } },
      { id: "2", type: "VAR_SET", target: "B", value: { kind: "literal", value: 8 } },
      {
        id: "3",
        type: "WHILE",
        condition: {
          kind: "compare_word",
          left: { kind: "var", slot: "E" },
          op: "!=",
          right: { kind: "literal", value: "ok" },
        },
        children: [
          { id: "4", type: "OUTPUT_SAY", value: { kind: "var", slot: "A" } },
          { id: "5", type: "VAR_READ", target: "E" },
          { id: "6", type: "VAR_DIV2", target: "B" },
          {
            id: "7",
            type: "IF_ELSE",
            condition: {
              kind: "compare_word",
              left: { kind: "var", slot: "E" },
              op: "=",
              right: { kind: "literal", value: "plus" },
            },
            children: [
              {
                id: "8",
                type: "VAR_CHANGE",
                target: "A",
                op: "add",
                delta: { kind: "var", slot: "B" },
              },
            ],
            elseChildren: [
              {
                id: "9",
                type: "IF_ELSE",
                condition: {
                  kind: "compare_word",
                  left: { kind: "var", slot: "E" },
                  op: "=",
                  right: { kind: "literal", value: "moins" },
                },
                children: [
                  {
                    id: "10",
                    type: "VAR_CHANGE",
                    target: "A",
                    op: "sub",
                    delta: { kind: "var", slot: "B" },
                  },
                ],
              },
            ],
          },
        ],
      },
    ];

    const suite = runOracleSuite(level, binarySearch);
    expect(suite.passed).toBe(true);
    expect(suite.earnedBigO).toBe("O(log n)");
  });

  it("normalizes FR/EN homophones and numbers locally", () => {
    expect(normalizeInputForSpec("deux", { kind: "integer", min: 1, max: 5, prompt: "n" })).toBe(2);
    expect(normalizeInputForSpec("for", { kind: "integer", min: 1, max: 5, prompt: "n" })).toBe(4);
    expect(
      normalizeInputForSpec("avancer", {
        kind: "choice",
        options: [{ value: "avance", label: "Avance" }],
        allowFreeText: false,
        prompt: "dir",
      }),
    ).toBe("avance");
  });

  it("updates AST walkers, history, scoring, codegen, and v1->v2 progress migration", () => {
    const ifElse = createProgramBlock("IF_ELSE", "if1");
    const move = createProgramBlock("MOVE", "m1");
    const inserted = insertBlockIntoContainer([ifElse], "if1", move, "else");
    expect(inserted.inserted).toBe(true);
    expect(countProgramBlocks(inserted.blocks)).toBe(2);
    expect(collectUsedBlockTypes(inserted.blocks)).toEqual(["IF_ELSE", "COMMAND"]);
    expect(removeBlockById(inserted.blocks, "m1")).toHaveLength(1);
    expect(hasDirectRecursionWithoutGuard([{ id: "p", type: "PROC_CALL", proc: "P1" }])).toBe(true);

    const history = new ProgramHistory();
    expect(history.push({ program: inserted.blocks, proc1: [] })).toBe(true);
    expect(history.undo()?.program).toEqual([]);
    expect(history.redo()?.program).toHaveLength(1);

    const code = generateCode(inserted.blocks, [], "python");
    expect(code.code).toContain("else:");

    const level = makeBaseLevel({
      goals: [
        { id: "g1", x: 1, y: 0, floor: 0 },
        { id: "opt1", x: 2, y: 0, floor: 0, optional: true },
      ],
      winCondition: { mode: "hybrid", primary: { mode: "all_lit" } },
      sealRules: [
        {
          kind: "architect",
          maxCommands: 5,
          maxSteps: 10,
          requireAllOptionalLamps: true,
          tooltip: "Arch",
        },
      ],
    });
    const score = evaluateScore(level, {
      blocks: 4,
      steps: 8,
      timeSec: 12,
      optionalLampsLit: 1,
      optionalLampsTotal: 1,
    });
    expect(score.runicSeals).toContain("architect");
    expect(score.breakdown.optionalBonus).toBe(150);

    const migrated = migrateProgress({
      version: 1,
      worlds: {
        "cyber-grid": { unlocked: true, completedLevels: 1 },
        "plasma-foundry": { unlocked: true, completedLevels: 2 },
      },
      levels: {
        "1": {
          stars: 3,
          bestScore: 1000,
          bestCommands: 3,
          bestSteps: 3,
          bestTimeSec: 10,
          updatedAt: "2026-01-01T00:00:00Z",
        },
      },
    });
    expect(migrated.ok).toBe(true);
    if (migrated.ok) {
      expect(migrated.data.version).toBe(2);
      expect(migrated.data.worlds["abyssal-sanctum"]?.completedLevels).toBe(1);
      expect(migrated.data.worlds["ember-forge"]?.completedLevels).toBe(2);
      expect(migrated.data.levels["1"]?.runicSeals).toEqual([]);
    }
  });

  it("blocks brute-force spam on probeMode and strictGate:false whisper gates (C1)", () => {
    const probeLevel = makeBaseLevel({
      layout: [
        { x: 0, y: 0, floor: 0, type: "echo_monolith", height: 0, id: "probe", probeMode: true },
      ],
      goals: [],
      winCondition: {
        mode: "whisper_speech",
        target: { kind: "oracle_expected" },
        gateId: "probe",
      },
      oracleCases: [{ id: "t6", label: "T=6", expectedSpeech: 6, n: 15 }],
    });

    const spamLoop: ProgramBlock[] = [
      {
        id: "1",
        type: "LOOP",
        count: { kind: "literal", value: 15 },
        children: [
          {
            id: "2",
            type: "VAR_CHANGE",
            target: "A",
            op: "add",
            delta: { kind: "literal", value: 1 },
          },
          { id: "3", type: "OUTPUT_SAY", value: { kind: "var", slot: "A" } },
        ],
      },
    ];
    const spamRes = runOracleSuite(probeLevel, spamLoop);
    expect(spamRes.passed).toBe(false);
    expect(spamRes.failedCase?.result.status).toBe("FAIL");
    if (spamRes.failedCase?.result.status === "FAIL") {
      expect(spamRes.failedCase.result.failReason).toBe("WRONG_SPEECH");
    }

    const nonStrictLevel = makeBaseLevel({
      layout: [
        { x: 0, y: 0, floor: 0, type: "ground", height: 0 },
        {
          x: 1,
          y: 0,
          floor: 0,
          type: "whisper_gate",
          height: 0,
          id: "wg1",
          strictGate: false,
          whisperTarget: { kind: "literal", value: "open" },
        },
      ],
      goals: [],
      winCondition: {
        mode: "whisper_speech",
        target: { kind: "literal", value: "open" },
        gateId: "wg1",
      },
    });
    const wrongLast = runProgram(nonStrictLevel, [
      { id: "1", type: "OUTPUT_SAY", value: { kind: "literal_word", value: "open" } },
      { id: "2", type: "OUTPUT_SAY", value: { kind: "literal_word", value: "wrong" } },
    ]);
    expect(wrongLast.status).toBe("FAIL");
    if (wrongLast.status === "FAIL") {
      expect(wrongLast.failReason).toBe("WRONG_SPEECH");
    }
  });

  it("enforces maxStepsByOracleCase and hybrid optional lamps in scoring (C2, C4, H1)", () => {
    const level = makeBaseLevel({
      goals: [
        { id: "g1", x: 1, y: 0, floor: 0 },
        { id: "opt1", x: 2, y: 0, floor: 0, optional: true },
      ],
      winCondition: { mode: "hybrid", primary: { mode: "all_lit" } },
      parCommands: 5,
      parSteps: 5,
      oracleCases: [{ id: "t1", label: "T=1", n: 15 }],
      sealRules: [
        {
          kind: "swift",
          bigOBadge: "O(log n)",
          maxStepsByOracleCase: { t1: 4 },
          tooltip: "Fast",
        },
        {
          kind: "architect",
          requireAllOptionalLamps: true,
          tooltip: "All optional",
        },
      ],
    });

    // Without oracleSuite or with slow oracleSuite, swift seal must NOT be awarded
    // With 0/1 optional lamps, 3 stars and architect seal must NOT be awarded
    const scoreNoOpt = evaluateScore(level, {
      blocks: 2,
      steps: 2,
      timeSec: 5,
      optionalLampsLit: 0,
    });
    expect(scoreNoOpt.stars).toBeLessThan(3);
    expect(scoreNoOpt.runicSeals).not.toContain("swift");
    expect(scoreNoOpt.runicSeals).not.toContain("architect");
  });

  it("rejects prototype keys and normalizes diacritics/punctuation in phonetic.ts (C3, C5)", () => {
    expect(
      normalizeInputForSpec("toString", { kind: "integer", min: 1, max: 5, prompt: "n" }),
    ).toBeNull();
    expect(
      normalizeInputForSpec("toString", {
        kind: "choice",
        options: [{ value: "open", label: "open" }],
        allowFreeText: false,
        prompt: "w",
      }),
    ).toBeNull();
    expect(normalizeSpokenWord("Lumière!")).toBe("lumiere");
    expect(normalizeInputForSpec("deux.", { kind: "integer", min: 1, max: 5, prompt: "n" })).toBe(
      2,
    );
    expect(
      normalizeInputForSpec("dix sept", { kind: "integer", min: 1, max: 20, prompt: "n" }),
    ).toBe(17);
  });

  it("guards empty input coercion, facing probeMode VAR_READ, limits, and codegen (C6, C7, H2-H4)", () => {
    // C6: empty string in dynamic_count must fail, not coerce to 0
    const dynLevel = makeBaseLevel({
      goals: [{ id: "g1", x: 1, y: 0, floor: 0 }],
      winCondition: {
        mode: "dynamic_count",
        truth: { kind: "input", index: 0 },
        alsoReachExit: false,
      },
    });
    const emptyInputRes = runProgram(
      dynLevel,
      [{ id: "1", type: "COMMAND", command: "TURN_R" }],
      [],
      [""],
    );
    expect(emptyInputRes.status).toBe("FAIL");

    // C7: VAR_READ -> [E] reads faced probeMode gate
    const facingProbeLevel = makeBaseLevel({
      layout: [
        { x: 0, y: 0, floor: 0, type: "ground", height: 0 },
        {
          x: 1,
          y: 0,
          floor: 0,
          type: "whisper_gate",
          height: 0,
          id: "probe_gate",
          probeMode: true,
          whisperTarget: { kind: "literal", value: 10 },
        },
      ],
      goals: [],
      winCondition: { mode: "reach_exit" },
    });
    const probeRes = runProgram(facingProbeLevel, [
      { id: "1", type: "OUTPUT_SAY", value: { kind: "literal_num", value: 5 } },
      { id: "2", type: "VAR_READ", target: "E" },
    ]);
    expect(probeRes.finalState.vars.E).toBe("plus");

    // M5: LOOP > MAX_STEPS fails with STEP_LIMIT
    const loopOverflow = runProgram(makeBaseLevel(), [
      {
        id: "1",
        type: "LOOP",
        count: { kind: "literal", value: 500 },
        children: [
          {
            id: "2",
            type: "VAR_CHANGE",
            target: "A",
            op: "add",
            delta: { kind: "literal", value: 1 },
          },
        ],
      },
    ]);
    expect(loopOverflow.status).toBe("FAIL");
    if (loopOverflow.status === "FAIL") {
      expect(loopOverflow.failReason).toBe("STEP_LIMIT");
    }

    // M6: both-branch IF_ELSE recursion detected
    expect(
      hasDirectRecursionWithoutGuard([
        {
          id: "if1",
          type: "IF_ELSE",
          condition: { kind: "front_clear" },
          children: [{ id: "p1", type: "PROC_CALL", proc: "P1" }],
          elseChildren: [{ id: "p2", type: "PROC_CALL", proc: "P1" }],
        },
      ]),
    ).toBe(true);

    // H4: codegen param detection, precedence parentheses, and quote escaping
    const code = generateCode(
      [{ id: "c1", type: "PROC_CALL", proc: "P1" }],
      [
        {
          id: "v1",
          type: "VAR_SET",
          target: "A",
          value: { kind: "param" },
        },
        {
          id: "if1",
          type: "IF_ELSE",
          condition: {
            kind: "and",
            left: {
              kind: "or",
              left: { kind: "front_clear" },
              right: { kind: "on_exit" },
            },
            right: {
              kind: "compare_word",
              left: { kind: "var", slot: "E" },
              op: "=",
              right: { kind: "literal", value: "d'eux" },
            },
          },
          children: [],
        },
      ],
      "javascript",
    );
    expect(code.code).toContain("function p1(n)");
    expect(code.code).toContain("(frontClear() || onExit()) && E === 'd\\'eux'");
  });

  it("resets WAITING_FOR_INPUT status when scrubbing backward and blocks filtered TTS (Pass 2)", async () => {
    setActivePinia(createPinia());
    const store = useGameStore();
    store.loadLevel(25);
    store.setProgram([
      { id: "1", type: "INPUT_ASK", target: "E" },
      { id: "2", type: "OUTPUT_SAY", value: { kind: "var", slot: "E" } },
    ]);
    const exec = useExecution();
    exec.stepForward();
    expect(store.status).toBe("WAITING_FOR_INPUT");

    exec.stepBackward();
    expect(store.status).toBe("IDLE");
    expect(store.pendingPrompt).toBeNull();

    // Voice output must NOT speak when server returns CONTENT_FILTERED
    const speakMock = vi.fn();
    const cancelMock = vi.fn();
    vi.stubGlobal("window", {
      speechSynthesis: { speak: speakMock, cancel: cancelMock },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        json: async () => ({ ok: false, error: "CONTENT_FILTERED" }),
      })),
    );
    const voice = useVoiceOutput();
    await voice.speak("merde", "fr");
    expect(speakMock).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
