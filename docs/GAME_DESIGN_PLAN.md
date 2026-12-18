# Algorune — Game Design & Technical Plan

> [!NOTE]
> **Superseded for Campaign, Worlds & Game Loop (v2):** The legacy 4-world / 20-level campaign and v1 block set below have been superseded by the approved **40-Level v2.2 Master Spec** in [WORLD_AND_LEVEL_BLUEPRINT.md](./WORLD_AND_LEVEL_BLUEPRINT.md) (6 Campaign Worlds + 4-Trial Master's Sanctum, 1–5 lanes / 1–2 floors / fragmented islands / open fields, Variables, `WHILE`, Voice/Text Input & Voipi TTS `SAY`, Gemini SFX, Multi-Path Runic Mastery & True Big-O, and Input-Tape Replay VM). Technical notes below remain as v1 historical reference.

> **Positioning:** Web-First Indie algorithmic puzzle game for ages **7–20** (bilingual **FR / EN**), set in the **Mystic Bioluminescent Monolith Ruins** universe (see [ART_DIRECTION.md](./ART_DIRECTION.md)), built on **Nuxt 4.7 + Nitro v3 (`nitro`) + ViteHub (`vite-hub/nuxt`)** targeting **Cloudflare Workers**.

---

## 1. Core Design Pillars

1. **Low Floor (Ages 7–11), High Ceiling (Ages 12–20)**
   - _Early Sanctums_: Wordless visual onboarding (Kishōtenketsu 4-step arcs), carved rune-to-tile visual matching, `>= 44px` tactile controls, focused-container tap-to-insert for mobile browsers, playful Sprite Bot animations & procedural Web Audio chimes.
   - _Deeper Sanctums_: Synchronized **Live Code Drawer** (FR/EN Pseudocode → Python / JavaScript), **Time-Travel Step Debugger** (`Step Back / Step Forward`), **Procedures (`PROC 1`) & Recursion**, and **Curated Big-O Mastery Seals** (`O(1)`, `O(log n)`, `O(n)`, `O(n²)`).
2. **Duolingo / Candy-Crush Winding Ruin Trail (`/worlds`)**
   - Clean single-track vertical S-curve stone trail awakening with bioluminescent energy as nodes are cleared.
   - Distinct node seals: Standard, **Faded Parsons**, **Debug ("Répare le Sanctuaire")**, **Shortcut Challenge**, **Boss**, and **Milestone Chests every 5 levels** (unlocking Sprite Bot scarf/eye cosmetics & **Streak Freezes** — zero pay-to-win).
3. **20-Level Calibrated DDA Tension Curve (NotebookLM Research)**
   - **Lv 1–5 (World 1 — Abyssal Sanctum)**: `100%` onboarding flow (`1.0` avg attempts, zero punishment) + **Chest #1**.
   - **Lv 6–10 (World 2 — Ember Forge)**: `90–95%` climb (`Lv 6–9`) → **Boss Lv 10** (`60–70%`, controlled near-miss) + **Chest #2**.
   - **Lv 11–15 (World 3 — Astral Observatory)**: Post-boss relief plateau (`Lv 11–13`, `95–100%`) → `IF_RUNE` conditionals & teleporter shortcuts + **Chest #3**.
   - **Lv 16–20 (World 4 — Sunken Jade Temple)**: `PROC 1` procedures & cracked slabs → **Peak Boss Lv 18** (`50–60%`) → **Lv 19–20 Closing Victory** (`90–95%`, never end a session on a failure) + **Chest #4**.
   - **2-Fail Gentle DDA Safety Net**: After 2 consecutive failed runs on a stage, softly highlight the first hint rune or offer gentle scaffolding so learners achieve a restorative 3rd-attempt win.
4. **Non-Punitive Timer, Composite Scoring & Curated Big-O Seals**
   - Soft level timer awards a **Time Bonus** when cleared under `parTimeSec` (never causes a stressful timeout fail).
   - **Composite Score**: `Base Clear (500) + Cleverness/Blocks (up to 300) + Efficiency/Steps (up to 300) + Time Bonus (up to 200)` → **Total Points**, **1–3★** (`1★` validates the skill atom; `2–3★` reward optimization, never gating progression), and **Grade (`S/A/B/C`)**.
   - **Curated Big-O Mastery Seals (No Fake AST Guessing)**: Each level defines an explicit `sealRule` in its JSON (e.g., _"Use the teleporter shortcut in ≤ 8 steps → `O(log n)` Crescent Seal"_ or _"Compress the corridor with a Loop in ≤ 4 blocks → `O(n)` Conduit Seal"_) paired with a 1-line educational analogy tooltip so CS vocabulary is taught honestly.
5. **Daily Ruin Trial & Streak Habit**
   - Daily streak with **Streak Freezes** earned from Milestone Chests.
   - **Constrained Procedural Daily Ruin Trial (Phase 4)**: Owned `SplitMix64` PRNG (`shared/engine/rng.ts`) + constrained template/path generator (`shared/engine/generator.ts`) validated by the bounded BFS solver and a 200-seed CI sweep test.

---

## 2. Core Data Contracts & Engine Rules (`shared/`)

### Zod v4 Schemas (`shared/schemas/`) — Single Source of Truth

`app/types/game.ts` re-exports all domain types from `#shared/schemas/*` (`z.infer`) — zero manual type duplication.

- **`LocalizedTextSchema`**: `z.union([z.string(), z.object({ fr: z.string(), en: z.string() })])` + `localize()` helper (keeps builder inputs and existing tests compatible).
- **`TileSchema` (No Rune Collision)**:
  - `sensorRune?: 'circle' | 'triangle' | 'diamond' | 'hexagon'` — sensed by `IF_RUNE` blocks.
  - `linkRune?: 'circle' | 'triangle' | 'diamond' | 'hexagon'` — visual pairing for `switch ↔ door` and `teleport` pairs (never triggers `IF_RUNE`).
  - `door` tiles default `state` to `false` (closed) in both VM and renderer; `cracked` tiles default `state` to `true` (intact).
- **`LevelSchema`**:
  - Adds `starterProgram?: ProgramBlock[]`, `starterProc1?: ProgramBlock[]`, `sampleSolution?: { main: ProgramBlock[]; proc1?: ProgramBlock[] }`, `parCommands`, `parSteps`, `parTimeSec`, `sealRule?`, `hints?`.
  - Legacy transform/migration on `WorldIdSchema` (`cyber-grid → abyssal-sanctum`, `plasma-foundry → ember-forge`, `quantum-core → astral-observatory`, `emerald-matrix → sunken-jade`) and `BlockTypeSchema` (`IF_COLOR → IF_RUNE`).
- **`ProgramBlockSchema`**: Uses Zod v4 getter recursion + explicit TS interface annotation so `typescript@6.0.3` (`strict: true`, `noUncheckedIndexedAccess: true`) never collapses recursive inference.
- **`ProgressSchema`**: Uses `z.partialRecord(WorldIdSchema, ...)` (Zod v4 `z.record` on enums requires all keys), integer `version`, `.bak` backup key, refuse newer versions, and permanent migration chain (`v1 → v2 → ...`).

### Deterministic Headless VM & Verification (`shared/engine/`)

- **Upfront `TraceFrame[]` Execution (`vm.ts`)**: Pure `runProgram(level, main, proc1)` computes the entire deterministic `TraceFrame[]` upfront (`< 1ms`). Playback (`Play / Pause / Step Back / Step Forward / 1×–4×`) simply scrubs a `cursor` index — stepping buttons are never locked, and `SvgStage.vue` binds transitions to `--step-duration` (`Math.min(260, stepMs * 0.75)ms`) so `4×` speed never overlaps.
- **Recursion & Limits**: `MAX_STEPS = 250`, `MAX_DEPTH = 64` (with tail-call optimization where applicable). Every `CALL P1` charges 1 step against `MAX_STEPS` so zero-move cycles terminate cleanly as `FAIL` (`StepLimit` / `RecursionLimit`).
- **Two-Layer Level Verification**:
  1. **Bounded BFS Reachability Checker (`solver.ts`, `MAX_STATES = 25_000`)**: Verifies physical reachability and catches soft-locks (e.g., switch behind its own door) in CI and `/builder`.
  2. **Mandatory `sampleSolution` CI Execution**: Every shipped campaign level includes a `sampleSolution` executed through `vm.ts` in Vitest CI to prove solvability under real `availableBlocks` + `maxCommands` and validate `parCommands` & `parSteps`.
- **Proportional Juice & Audio**:
  - `feedback(tier: 'small' | 'medium' | 'large', pos)` with subtle step impact animations, squash-and-stretch, WCAG 2.3.1 `prefers-reduced-motion` / reduce-flash support (no `time_scale` physics hit-stop).
  - `modules/audio-engine` Web Audio `GainNode` synth with `±1 semitone` / `±2 dB` SFX variation and SSR/Vitest silent adapter.

---

## 3. Execution Roadmap (5 Phases)

1. **Phase 1 — Foundation, Local Port Modules, Nitro v3 + ViteHub, `@nuxtjs/i18n`, Bug Fixes & Ruins/Runes Refactor**
   - Opt into Nitro v3 (`pnpm add nitro`) + install & configure `vite-hub/nuxt` (`vitehub: { host: 'cloudflare', bundle: true }`) per `vitehub/SKILL.md`; configure `@nuxtjs/i18n` (`no_prefix`, remove `/` `prerender: true`), `experimental.staticRoutes: true`, Zod `runtimeConfig`, and dual Vitest `projects` (`unit` + `nuxt`) + `tsconfig.vitest.json`.
   - Build `shared/ports/`, `shared/schemas/` (Zod v4 contracts + legacy migrations), `shared/engine/` (`ast`, `vm`, `tiles`, bounded `solver`, `scoring`), and local Nuxt modules (`modules/stage-renderer`, `modules/game-storage`, `modules/audio-engine`).
   - Fix all verified audit bugs (`GameEditor.vue` `:key="programKey"`, `GameViewport.vue` store decoupling + `zIndex` + responsive SVG `viewBox` + separate ground shadow + `door` default state + `switch` `targetId`/colors, `useExecution.ts` unchecked teleport + double sleep, `useLevelManager.ts` stop re-parsing entire pack on every `loadLevel`, `stores/game.ts` `hasNextLevel` vs custom IDs, `/builder` double header, `edge-cases-and-errors.test.ts` type errors, delete unused `GameModal.vue`, delete 2 MB legacy `public/worlds/*.jpg`).
   - Migrate `levels.json` into 4 Ruin World packs with `sampleSolution`, re-theme `worlds.ts` + `main.css` + `IsometricTile.vue` + `IsometricRobot.vue` (Sprite Bot + carved runes).
2. **Phase 2 — Rune-Carved Block Editor (`LOOP`, `IF_RUNE`, `PROC 1`, Undo/Redo, Mobile Touch)**
   - Replace toy blocks with sleek carved-stone chips + glowing Rune Medallions (`>`, Ouroboros pips, Forked Diamond, Nested P1).
   - Editable `LOOP` (`- / +` 1..9), `IF_RUNE` (`○ △ ◇ ⬡` targeting `sensorRune`), docked `PROC 1` slot + recursion guard, hash-tested Undo/Redo (1,000 random ops in Vitest), mobile focused-container tap-to-insert, `env(safe-area-inset-*)` + stack-based overlay manager.
3. **Phase 3 — Time-Travel Debugger, Timer/Scoring, Curated Big-O Seals & Live Code Bridge**
   - Deterministic `TraceFrame[]` cursor playback (`Play / Pause / Step Back / Step Forward / 1×–4×`), nested `activeBlockId` glow, Sprite Bot failure animations + bilingual diagnostics, soft timer + Composite Score/Rank S/Curated Big-O Seal victory slab, synchronized Pseudocode/Python/JS drawer (`{ code, lineToBlockId }`), and 2-fail gentle DDA.
4. **Phase 4 — Winding Ruin Roadmap (`/worlds`), 20-Level DDA Campaign & Procedural Daily Ruin Trial**
   - Clean single-track vertical S-curve Ruin Trail with Sprite Bot avatar, Milestone Chests every 5 levels, 20 handcrafted bilingual levels (all verified by `sampleSolution` + bounded BFS in CI) with 3-tier hints, plus constrained procedural **Daily Ruin Trial** (`shared/engine/rng.ts` `SplitMix64` + `generator.ts` + 200-seed CI sweep) & Streak Freezes.
5. **Phase 5 — Audio Juice, Ruin Conduits, Builder Clear-Check & Optional PixiJS v8**
   - Procedural Web Audio SFX (`modules/audio-engine`), glowing floor energy conduits (`switch ↔ door`, `teleport` pairs), Builder **Clear Check** (auto-Verified Par) + `lz-string` shareable URLs (`/play?share=...`), asset provenance manifest (`docs/assets/asset-manifest.json`), and optional `PixiStage.client.vue` adapter (`logicbotStage: { driver: 'pixi' }`).
