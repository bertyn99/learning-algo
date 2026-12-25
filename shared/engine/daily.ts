import type { BlackBoxMode, Level, Tile } from "../schemas/level.zod";
import type { RuneGlyph, WorldId } from "../schemas/world.zod";

export const DAILY_BASE_WEIGHTS: Record<BlackBoxMode, number> = {
  reverse_replay: 45,
  veiled_sanctum: 32,
  echo_probe: 23,
};

/** Multiplicative cooldown applied when a mode appeared `d` days ago (1..7). */
const COOLDOWN_BY_AGE: Record<number, number> = {
  1: 0.15,
  2: 0.4,
  3: 0.65,
  4: 0.85,
  5: 0.85,
  6: 0.85,
  7: 0.85,
};

const ALL_MODES: readonly BlackBoxMode[] = ["reverse_replay", "veiled_sanctum", "echo_probe"];
const ALL_RUNES: readonly RuneGlyph[] = ["circle", "triangle", "diamond", "hexagon"];

export interface DailyModeProbability {
  mode: BlackBoxMode;
  baseWeight: number;
  adjustedWeight: number;
  probability: number;
}

export interface DailyRollResult {
  dateKey: string;
  mode: BlackBoxMode;
  seed: number;
  weights: DailyModeProbability[];
  recentHistory: Array<{ dateKey: string; mode: BlackBoxMode }>;
}

/**
 * Formats a Date as a local calendar date key `YYYY-MM-DD`, matching streak tracking.
 */
export function toLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Shifts a `YYYY-MM-DD` key by `deltaDays` using pure calendar arithmetic (DST-safe).
 */
export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [yStr, mStr, dStr] = dateKey.split("-");
  const utc = Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr) + deltaDays);
  const dt = new Date(utc);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * FNV-1a 32-bit string hash for seeding SplitMix64 deterministically.
 */
function hashString(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Deterministic SplitMix64-inspired PRNG returning floats in [0, 1).
 * Uses BigInt for exact 64-bit mixing identically in browser, Node, and Cloudflare Workers.
 */
export function createSplitMix64(seedInput: number | string): () => number {
  let state = BigInt(typeof seedInput === "number" ? seedInput >>> 0 : hashString(seedInput));
  const mask = 0xffffffffffffffffn;
  const gamma = 0x9e3779b97f4a7c15n;
  const mul1 = 0xbf58476d1ce4e5b9n;
  const mul2 = 0x94d049bb133111ebn;

  return () => {
    state = (state + gamma) & mask;
    let z = state;
    z = ((z ^ (z >> 30n)) * mul1) & mask;
    z = ((z ^ (z >> 27n)) * mul2) & mask;
    z = z ^ (z >> 31n);
    return Number(z >> 11n) / 2 ** 53;
  };
}

function computeAdjustedWeights(recentModes: readonly BlackBoxMode[]): DailyModeProbability[] {
  const adjusted: Record<BlackBoxMode, number> = {
    reverse_replay: DAILY_BASE_WEIGHTS.reverse_replay,
    veiled_sanctum: DAILY_BASE_WEIGHTS.veiled_sanctum,
    echo_probe: DAILY_BASE_WEIGHTS.echo_probe,
  };

  // recentModes[0] = yesterday (age 1), recentModes[6] = 7 days ago (age 7)
  for (let idx = 0; idx < recentModes.length && idx < 7; idx += 1) {
    const mode = recentModes[idx];
    if (!mode) continue;
    const age = idx + 1;
    const mult = COOLDOWN_BY_AGE[age] ?? 1;
    adjusted[mode] *= mult;
  }

  const total = adjusted.reverse_replay + adjusted.veiled_sanctum + adjusted.echo_probe || 1;

  return ALL_MODES.map((mode) => ({
    mode,
    baseWeight: DAILY_BASE_WEIGHTS[mode],
    adjustedWeight: Math.round(adjusted[mode] * 100) / 100,
    probability: Math.round((adjusted[mode] / total) * 1000) / 1000,
  }));
}

function pickModeFromWeights(weights: readonly DailyModeProbability[], roll: number): BlackBoxMode {
  const total = weights.reduce((sum, w) => sum + w.adjustedWeight, 0);
  let cursor = roll * total;
  for (const w of weights) {
    cursor -= w.adjustedWeight;
    if (cursor <= 0) {
      return w.mode;
    }
  }
  return weights[weights.length - 1]?.mode ?? "reverse_replay";
}

/**
 * Computes the deterministic, stateless weighted roll for `dateKey` using a
 * 7-day rolling decay window reconstructed from `(salt, date)`.
 */
export function rollDailyMode(dateKey: string, salt = "default"): DailyRollResult {
  const windowDays = 14;
  const history: Array<{ dateKey: string; mode: BlackBoxMode }> = [];
  let targetWeights: DailyModeProbability[] = computeAdjustedWeights([]);
  let targetMode: BlackBoxMode = "reverse_replay";

  for (let offset = -windowDays; offset <= 0; offset += 1) {
    const curDate = shiftDateKey(dateKey, offset);
    const recentModes = history
      .slice(-7)
      .reverse()
      .map((entry) => entry.mode);
    const weights = computeAdjustedWeights(recentModes);
    const rng = createSplitMix64(`${salt}:mode:${curDate}`);
    const mode = pickModeFromWeights(weights, rng());

    if (offset === 0) {
      targetWeights = weights;
      targetMode = mode;
    } else {
      history.push({ dateKey: curDate, mode });
    }
  }

  return {
    dateKey,
    mode: targetMode,
    seed: hashString(`${salt}:level:${dateKey}`),
    weights: targetWeights,
    recentHistory: history.slice(-7).reverse(),
  };
}

function groundTile(x: number, y: number, extra: Partial<Tile> = {}): Tile {
  return {
    x,
    y,
    floor: 0,
    type: "ground",
    height: 0,
    strictGate: false,
    probeMode: false,
    ...extra,
  };
}

function decoTile(x: number, y: number, height = 1): Tile {
  return {
    x,
    y,
    floor: height >= 2 ? 1 : 0,
    type: "ground",
    height,
    strictGate: false,
    probeMode: false,
    decorative: true,
  };
}

/**
 * Template 1 — "Replay Inversé" (Clash of Code Reverse style)
 * Corridor where a sensor rune dictates when to light a crystal beacon.
 * Two contrasting visible Echoes make the hidden rule uniquely deducible.
 */
function buildReverseReplayLevel(dateKey: string, rng: () => number): Level {
  const worldPool: WorldId[] = ["ember-forge", "astral-observatory"];
  const worldId = worldPool[Math.floor(rng() * worldPool.length)] ?? "ember-forge";
  const runeIdx = Math.floor(rng() * ALL_RUNES.length);
  const triggerRune = ALL_RUNES[runeIdx] ?? "diamond";
  const decoyRune = ALL_RUNES[(runeIdx + 1) % ALL_RUNES.length] ?? "circle";
  const length = 5 + Math.floor(rng() * 2); // 5 or 6 tiles long

  // Choose two contrasting rune positions for base/e1, e2, and hidden e3
  const p1 = 1 + Math.floor(rng() * (length - 3));
  const p2 = length - 2;

  const layout: Tile[] = [];
  // Decorative top border pillars (never behind goal in dark biomes: stay height 1)
  layout.push(decoTile(0, 0, 1));
  layout.push(decoTile(length - 1, 0, 1));
  // Main active corridor at y=1
  for (let x = 0; x < length; x += 1) {
    const rune = x === p1 || x === p2 ? triggerRune : x === length - 1 ? undefined : decoyRune;
    layout.push(
      groundTile(x, 1, {
        ...(rune ? { sensorRune: rune } : {}),
        ...(x === length - 1 ? { type: "exit", id: "exit_main" } : {}),
      }),
    );
  }
  // Bottom decorative frame
  layout.push(decoTile(1, 2, 0));
  layout.push(decoTile(length - 2, 2, 0));

  const goals = [
    {
      id: "g1",
      x: p1,
      y: 1,
      floor: 0 as const,
      initialLit: false,
      targetLit: true,
      optional: false,
    },
    {
      id: "g2",
      x: p2,
      y: 1,
      floor: 0 as const,
      initialLit: false,
      targetLit: true,
      optional: false,
    },
  ];

  // Hidden echo shifts trigger rune position so hardcoded LIGHT steps fail
  const hPos = p1 + 1 < p2 ? p1 + 1 : Math.max(1, p1 - 1);

  return {
    schemaVersion: 2,
    id: 900,
    code: `D-${dateKey.slice(5)}`,
    title: {
      fr: `Écho Inversé · ${dateKey}`,
      en: `Reverse Echo · ${dateKey}`,
    },
    description: {
      fr: `Observez le Bot Fantôme sur les Échos A et B, puis reproduisez la règle cachée (allumer uniquement sur ${triggerRune}) avant la sortie.`,
      en: `Watch the Ghost Bot on Echoes A and B, then reproduce the hidden rule (light only on ${triggerRune}) before the exit.`,
    },
    worldId,
    topology: {
      archetype: "lanes",
      lanes: 1,
      floors: 1,
      gridWidth: length,
      gridHeight: 3,
    },
    layout,
    start: { x: 0, y: 1, floor: 0, dir: "E" },
    goals,
    lightMode: "toggle",
    winCondition: {
      mode: "hybrid",
      primary: { mode: "exact_state" },
    },
    availableBlocks: ["MOVE", "LIGHT", "LOOP", "IF_RUNE", "IF_ELSE", "WHILE"],
    maxCommands: 10,
    parCommands: 5,
    parSteps: length * 2 + 2,
    parTimeSec: 90,
    oracleCases: [
      {
        id: "e1",
        label: { fr: "Écho A (visible)", en: "Echo A (visible)" },
        n: length,
      },
      {
        id: "e2",
        label: { fr: "Écho B (visible)", en: "Echo B (visible)" },
        n: length,
        tileOverrides: [
          { x: p1, y: 1, floor: 0, sensorRune: decoyRune },
          { x: hPos, y: 1, floor: 0, sensorRune: triggerRune },
        ],
        goalOverrides: [
          {
            id: "g1",
            x: hPos,
            y: 1,
            floor: 0,
            initialLit: false,
            targetLit: true,
            optional: false,
          },
          {
            id: "g2",
            x: p2,
            y: 1,
            floor: 0,
            initialLit: false,
            targetLit: true,
            optional: false,
          },
        ],
      },
      {
        id: "e3",
        label: { fr: "Écho C (caché)", en: "Echo C (hidden)" },
        n: length,
        tileOverrides: [
          { x: p1, y: 1, floor: 0, sensorRune: decoyRune },
          { x: p2, y: 1, floor: 0, sensorRune: decoyRune },
          { x: hPos, y: 1, floor: 0, sensorRune: triggerRune },
        ],
        goalOverrides: [
          {
            id: "g1",
            x: hPos,
            y: 1,
            floor: 0,
            initialLit: false,
            targetLit: true,
            optional: false,
          },
        ],
      },
    ],
    sealRules: [
      {
        kind: "compact",
        maxCommands: 5,
        bigOBadge: "O(n)",
        maxStepsByOracleCase: {
          e1: length * 2,
          e2: length * 2,
          e3: length * 2,
        },
        tooltip: {
          fr: "Résoudre en 5 runes ou moins",
          en: "Solve in 5 runes or fewer",
        },
      },
    ],
    sampleSolutions: [
      {
        tier: "clear",
        expectedBigO: "O(n)",
        program: {
          main: [
            {
              id: "r_lp",
              type: "LOOP",
              count: { kind: "literal", value: length - 1 },
              children: [
                { id: "r_mv", type: "COMMAND", command: "MOVE" },
                {
                  id: "r_if",
                  type: "IF_ELSE",
                  condition: { kind: "on_rune", rune: triggerRune },
                  children: [{ id: "r_lt", type: "COMMAND", command: "LIGHT" }],
                },
              ],
            },
          ],
          proc1: [],
        },
      },
      {
        tier: "compact",
        expectedBigO: "O(n)",
        program: {
          main: [
            {
              id: "c_wh",
              type: "WHILE",
              condition: { kind: "not", expr: { kind: "on_exit" } },
              children: [
                { id: "c_mv", type: "COMMAND", command: "MOVE" },
                {
                  id: "c_if",
                  type: "IF_ELSE",
                  condition: { kind: "on_rune", rune: triggerRune },
                  children: [{ id: "c_lt", type: "COMMAND", command: "LIGHT" }],
                },
              ],
            },
          ],
          proc1: [],
        },
      },
    ],
    antiHardcodeProgram: {
      main: [
        {
          id: "ah_lp",
          type: "LOOP",
          count: { kind: "literal", value: length - 1 },
          children: [{ id: "ah_mv", type: "COMMAND", command: "MOVE" }],
        },
      ],
      proc1: [],
    },
    hints: [
      {
        fr: "Comparez la tuile où le Bot Fantôme s’illumine dans l’Écho A et dans l’Écho B.",
        en: "Compare the tile where the Ghost Bot lights up in Echo A and Echo B.",
      },
      {
        fr: `Regardez le glyphe sous la balise : seul ${triggerRune} déclenche l’allumage.`,
        en: `Check the glyph beneath the beacon: only ${triggerRune} triggers ignition.`,
      },
      {
        fr: `Utilisez Tant que (pas sur la sortie) → Avancer → Si sur ${triggerRune} alors Allumer.`,
        en: `Use While (not on exit) → Move → If on ${triggerRune} then Light.`,
      },
    ],
    blackBox: {
      mode: "reverse_replay",
      hideDescription: true,
      veiledFeatures: [],
      visibleEchoIds: ["e1", "e2"],
      showTargetPreview: true,
    },
  };
}

/**
 * Template 2 — "Le Sanctuaire Voilé"
 * Memory corridor where tile values & threshold gate requirements are veiled until probed.
 * Player reads [A] dynamically and loops [A] times (or adapts across Oracle cases).
 */
function buildVeiledSanctumLevel(dateKey: string, rng: () => number): Level {
  const worldPool: WorldId[] = ["sunken-jade", "runestone-citadel"];
  const worldId = worldPool[Math.floor(rng() * worldPool.length)] ?? "sunken-jade";
  const baseVal = 2 + Math.floor(rng() * 2); // 2 or 3
  const altVal = baseVal === 2 ? 3 : 2;
  const hiddenVal = 4;
  const length = 6;

  const layout: Tile[] = [
    decoTile(0, 0, 1),
    decoTile(2, 0, 0),
    decoTile(5, 0, 1),
    groundTile(0, 1, { tileValue: baseVal }),
    groundTile(1, 1, { type: "shard", id: "sh_1", state: true }),
    groundTile(2, 1, { type: "shard", id: "sh_2", state: true }),
    groundTile(3, 1, { type: "shard", id: "sh_3", state: true }),
    groundTile(4, 1, {
      type: "threshold_gate",
      id: "tg_main",
      threshold: { slot: "A", minVar: baseVal, minShards: 1, matchShards: false },
    }),
    groundTile(5, 1, { type: "exit", id: "exit_main" }),
    decoTile(0, 2, 0),
    decoTile(4, 2, 1),
  ];

  return {
    schemaVersion: 2,
    id: 900,
    code: `D-${dateKey.slice(5)}`,
    title: {
      fr: `Sanctuaire Voilé · ${dateKey}`,
      en: `Veiled Sanctum · ${dateKey}`,
    },
    description: {
      fr: "Lisez la valeur voilée au départ dans [A], puis franchissez la porte à seuil variable jusqu’à la sortie sur tous les Échos.",
      en: "Read the veiled starting value into [A], then pass the variable threshold gate to the exit across all Echoes.",
    },
    worldId,
    topology: {
      archetype: "lanes",
      lanes: 1,
      floors: 1,
      gridWidth: length,
      gridHeight: 3,
    },
    layout,
    start: { x: 0, y: 1, floor: 0, dir: "E" },
    goals: [],
    lightMode: "ignite_only",
    winCondition: { mode: "reach_exit" },
    availableBlocks: ["MOVE", "VAR_READ", "VAR_SET", "VAR_CHANGE", "LOOP", "LOOP_VAR", "WHILE"],
    maxCommands: 8,
    parCommands: 5,
    parSteps: 10,
    parTimeSec: 90,
    oracleCases: [
      {
        id: "e1",
        label: { fr: "Écho A (visible)", en: "Echo A (visible)" },
        n: baseVal,
      },
      {
        id: "e2",
        label: { fr: "Écho B (visible)", en: "Echo B (visible)" },
        n: altVal,
        tileOverrides: [
          { x: 0, y: 1, floor: 0, tileValue: altVal },
          {
            x: 4,
            y: 1,
            floor: 0,
            threshold: { slot: "A", minVar: altVal, minShards: 1, matchShards: false },
          },
        ],
      },
      {
        id: "e3",
        label: { fr: "Écho C (caché)", en: "Echo C (hidden)" },
        n: hiddenVal,
        tileOverrides: [
          { x: 0, y: 1, floor: 0, tileValue: hiddenVal },
          {
            x: 4,
            y: 1,
            floor: 0,
            threshold: { slot: "A", minVar: hiddenVal, minShards: 1, matchShards: false },
          },
        ],
      },
    ],
    sealRules: [
      {
        kind: "compact",
        maxCommands: 5,
        bigOBadge: "O(n)",
        maxStepsByOracleCase: {
          e1: 10,
          e2: 10,
          e3: 10,
        },
        tooltip: {
          fr: "Utiliser la mémoire [A] en 5 runes max",
          en: "Use memory crystal [A] in 5 runes max",
        },
      },
    ],
    sampleSolutions: [
      {
        tier: "compact",
        expectedBigO: "O(n)",
        program: {
          main: [
            { id: "v_rd", type: "VAR_READ", target: "A" },
            {
              id: "v_wh",
              type: "WHILE",
              condition: { kind: "not", expr: { kind: "on_exit" } },
              children: [{ id: "v_mv", type: "COMMAND", command: "MOVE" }],
            },
          ],
          proc1: [],
        },
      },
    ],
    antiHardcodeProgram: {
      main: [
        { id: "ah_set", type: "VAR_SET", target: "A", value: { kind: "literal", value: baseVal } },
        {
          id: "ah_lp",
          type: "LOOP",
          count: { kind: "literal", value: 5 },
          children: [{ id: "ah_mv", type: "COMMAND", command: "MOVE" }],
        },
      ],
      proc1: [],
    },
    hints: [
      {
        fr: "La dalle de départ cache un nombre ? — utilisez Lire → [A] pour le récupérer.",
        en: "The starting tile hides a value ? — use Read → [A] to capture it.",
      },
      {
        fr: "La porte voilée vérifie la valeur de [A] avant de s’ouvrir.",
        en: "The veiled gate checks crystal [A] before opening.",
      },
      {
        fr: "Lire → [A], puis Tant que (pas sur la sortie) → Avancer résout tous les Échos.",
        en: "Read → [A], then While (not on exit) → Move solves every Echo.",
      },
    ],
    blackBox: {
      mode: "veiled_sanctum",
      hideDescription: true,
      veiledFeatures: ["tile_values", "thresholds"],
      visibleEchoIds: ["e1", "e2"],
      showTargetPreview: true,
    },
  };
}

/**
 * Template 3 — "L'Écho Sondeur"
 * Uses extended `probeMode: true` (`threshold_test`) on a veiled whisper_gate.
 * Player increments [A] and probes with SAY([A]) until the monolith responds "ok".
 */
function buildEchoProbeLevel(dateKey: string, rng: () => number): Level {
  const worldPool: WorldId[] = ["echo-caverns", "masters-sanctum"];
  const worldId = worldPool[Math.floor(rng() * worldPool.length)] ?? "echo-caverns";
  const t1 = 2 + Math.floor(rng() * 2); // 2 or 3
  const t2 = t1 + 1; // 3 or 4
  const t3 = 5;

  const layout: Tile[] = [
    decoTile(0, 0, 1),
    decoTile(2, 0, 1),
    groundTile(0, 1),
    groundTile(1, 1, {
      type: "whisper_gate",
      id: "probe_gate",
      probeMode: true,
      probeKind: "threshold_test",
      strictGate: false,
      whisperTarget: { kind: "oracle_expected" },
      threshold: { slot: "A", minVar: t1, minShards: 0, matchShards: false },
    }),
    groundTile(2, 1, { type: "exit", id: "exit_main" }),
    decoTile(1, 2, 0),
  ];

  return {
    schemaVersion: 2,
    id: 900,
    code: `D-${dateKey.slice(5)}`,
    title: {
      fr: `Écho Sondeur · ${dateKey}`,
      en: `Echo Probe · ${dateKey}`,
    },
    description: {
      fr: "Sondez la porte cachée en disant [A] et en lisant sa réponse dans [E] jusqu’à entendre « ok », puis franchissez la sortie.",
      en: "Probe the hidden gate by saying [A] and reading its reply into [E] until it says 'ok', then reach the exit.",
    },
    worldId,
    topology: {
      archetype: "lanes",
      lanes: 1,
      floors: 1,
      gridWidth: 3,
      gridHeight: 3,
    },
    layout,
    start: { x: 0, y: 1, floor: 0, dir: "E" },
    goals: [],
    lightMode: "ignite_only",
    winCondition: { mode: "reach_exit" },
    availableBlocks: [
      "MOVE",
      "VAR_SET",
      "VAR_CHANGE",
      "VAR_READ",
      "OUTPUT_SAY",
      "WHILE",
      "IF_WORD",
      "LOOP",
    ],
    maxCommands: 10,
    parCommands: 8,
    parSteps: 14,
    parTimeSec: 100,
    oracleCases: [
      {
        id: "e1",
        label: { fr: "Écho A (visible)", en: "Echo A (visible)" },
        expectedSpeech: t1,
        n: t1,
      },
      {
        id: "e2",
        label: { fr: "Écho B (visible)", en: "Echo B (visible)" },
        expectedSpeech: t2,
        n: t2,
        tileOverrides: [
          {
            x: 1,
            y: 1,
            floor: 0,
            threshold: { slot: "A", minVar: t2, minShards: 0, matchShards: false },
          },
        ],
      },
      {
        id: "e3",
        label: { fr: "Écho C (caché)", en: "Echo C (hidden)" },
        expectedSpeech: t3,
        n: t3,
        tileOverrides: [
          {
            x: 1,
            y: 1,
            floor: 0,
            threshold: { slot: "A", minVar: t3, minShards: 0, matchShards: false },
          },
        ],
      },
    ],
    sealRules: [
      {
        kind: "compact",
        maxCommands: 8,
        bigOBadge: "O(n)",
        maxStepsByOracleCase: {
          e1: t1 + 4,
          e2: t2 + 4,
          e3: t3 + 4,
        },
        tooltip: {
          fr: "Ouvrir la porte par sondage en 8 runes max",
          en: "Unlock the gate by probing in 8 runes max",
        },
      },
    ],
    sampleSolutions: [
      {
        tier: "compact",
        expectedBigO: "O(n)",
        program: {
          main: [
            { id: "p_set", type: "VAR_SET", target: "A", value: { kind: "literal", value: 1 } },
            {
              id: "p_wh",
              type: "WHILE",
              condition: {
                kind: "compare_word",
                left: { kind: "var", slot: "E" },
                op: "!=",
                right: { kind: "literal", value: "ok" },
              },
              children: [
                { id: "p_say", type: "OUTPUT_SAY", value: { kind: "var", slot: "A" } },
                { id: "p_rd", type: "VAR_READ", target: "E" },
                {
                  id: "p_inc",
                  type: "VAR_CHANGE",
                  target: "A",
                  op: "add",
                  delta: { kind: "literal", value: 1 },
                },
              ],
            },
            { id: "p_m1", type: "COMMAND", command: "MOVE" },
            { id: "p_m2", type: "COMMAND", command: "MOVE" },
          ],
          proc1: [],
        },
      },
    ],
    antiHardcodeProgram: {
      main: [
        { id: "ah_set", type: "VAR_SET", target: "A", value: { kind: "literal", value: t1 } },
        { id: "ah_say", type: "OUTPUT_SAY", value: { kind: "var", slot: "A" } },
        { id: "ah_m1", type: "COMMAND", command: "MOVE" },
        { id: "ah_m2", type: "COMMAND", command: "MOVE" },
      ],
      proc1: [],
    },
    hints: [
      {
        fr: "Cette porte écoute les nombres : utilisez Dire([A]) face à elle pour la sonder.",
        en: "This gate listens for numbers: use Say([A]) facing it to probe.",
      },
      {
        fr: "Après Dire([A]), lisez sa réponse dans [E] : tant que [E] ≠ « ok », augmentez [A] de 1.",
        en: "After Say([A]), read its reply into [E]: while [E] ≠ 'ok', increment [A] by 1.",
      },
      {
        fr: "[A]=1 ; Tant que [E] ≠ ok { Dire([A]), Lire→[E], [A]+=1 } ; Avancer ; Avancer.",
        en: "[A]=1 ; While [E] ≠ ok { Say([A]), Read→[E], [A]+=1 } ; Move ; Move.",
      },
    ],
    blackBox: {
      mode: "echo_probe",
      hideDescription: true,
      veiledFeatures: ["thresholds"],
      visibleEchoIds: ["e1", "e2"],
      showTargetPreview: true,
    },
  };
}

/**
 * Builds a parameterized Black-Box level for the requested mode and seed.
 */
export function buildBlackBoxLevel(mode: BlackBoxMode, dateKey: string, seed: number): Level {
  const rng = createSplitMix64(seed);
  switch (mode) {
    case "reverse_replay":
      return buildReverseReplayLevel(dateKey, rng);
    case "veiled_sanctum":
      return buildVeiledSanctumLevel(dateKey, rng);
    case "echo_probe":
      return buildEchoProbeLevel(dateKey, rng);
  }
}

/**
 * Generates the deterministic Daily Ruin Trial level and its weighted roll metadata
 * for a given local date key and user salt.
 */
export function generateDailyTrial(
  dateKey: string = toLocalDateKey(),
  salt = "default",
): { level: Level; roll: DailyRollResult } {
  const roll = rollDailyMode(dateKey, salt);
  const level = buildBlackBoxLevel(roll.mode, dateKey, roll.seed);
  return { level, roll };
}

/**
 * Generates a fresh spaced-repetition Echo Review variation for a specific concept
 * using the shared parameterized Black-Box templates (separate ID 901).
 */
export function generateEchoReviewLevel(
  conceptId: string,
  templateMode: BlackBoxMode,
  dateKey: string = toLocalDateKey(),
  salt = "default",
): Level {
  const seed = hashString(`${salt}:echo:${conceptId}:${dateKey}`);
  const base = buildBlackBoxLevel(templateMode, dateKey, seed);
  return {
    ...base,
    id: 901,
    code: `E-${dateKey.slice(5)}`,
    title: {
      fr: `Rappel d’Écho · ${dateKey}`,
      en: `Echo Review · ${dateKey}`,
    },
  };
}
