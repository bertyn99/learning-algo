# Algorune — Hexagonal Nuxt 4.7 + ViteHub Architecture Blueprint

> **Core Principle:** Put every volatile library (2D/WebGL renderer, persistence, audio) behind a **typed TypeScript Port** wired via **Nuxt 4 Local Modules (`modules/`)**, keep clean domain folders in **`app/`** (no `layers/` fragmentation), run **`shared/`** as 100% pure isomorphic TypeScript (Browser + Vitest + Cloudflare Workers), and power server primitives & deployment with **Nuxt 4.7 + Nitro v3 (`nitro`) + ViteHub (`vite-hub/nuxt`)**.

---

## 1. Runtime Stack (Nuxt 4.7 + Nitro v3 + ViteHub)

- **Nuxt `4.7.1`** with **Nitro v3 opt-in** (`pnpm add nitro`, using built-in `nitroLegacy` for Nuxt 4 module compatibility; cleanly reversible by removing `nitro` if an RC edge case appears).
- **ViteHub (`vite-hub/nuxt` `^0.15.0`)**:
  - Registered in `nuxt.config.ts` with `vitehub: { host: 'cloudflare' }` (ViteHub manages the Cloudflare Workers Nitro preset automatically — do not set a conflicting manual `nitro.preset`).
  - Features (`kv`, `database`, `rate-limit`) are added on demand via `pnpm vitehub add <feature> --dry-run` / `--yes` and verified with `pnpm vitehub bundle` + `pnpm vite-doctor . --config doctor.config.ts` (`vite-hub/doctor`).
- **Nuxt 4.7 & Toolchain Optimizations**:
  - `experimental.staticRoutes: true` (fixed route table at build time → faster SSR).
  - TypeScript 7.1 via **`tsrs`** (`typescript` aliased to `npm:tsrs@^7.1.0-rc.5`) + `@vue/content-mapper` injected in `prepare:types` for `.vue` SFC type checking (`pnpm typecheck`: `tsrs -b --noEmit --runExternalCode`).
  - **`oxlint`** (`pnpm lint`) and **`oxfmt`** (`pnpm format` / `pnpm format:check`) for fast linting and formatting.
- **i18n & SSR**:
  - `@nuxtjs/i18n` (`strategy: 'no_prefix'`, FR/EN) with `useLocaleHead()` — **remove `routeRules: { '/': { prerender: true } }`** so Cloudflare Workers SSR `/` cleanly without browser-locale hydration mismatches.

---

## 2. Swappable Local Nuxt Port Modules (`modules/`)

Instead of coupling Vue pages to SVG, PixiJS, `localStorage`, or Web Audio directly, pages consume clean abstractions registered by local Nuxt modules at build time:

```ts
// nuxt.config.ts — switch drivers in 1 line; unused adapter is never bundled
export default defineNuxtConfig({
  logicbotStage: { driver: 'svg' },      // ↔ 'pixi' (PixiJS v8.22 in Phase 5+)
  logicbotStorage: { driver: 'local' },  // ↔ 'vitehub' (KV / D1 via vite-hub)
  logicbotAudio: { driver: 'webaudio' }, // ↔ 'silent' (Vitest)
})
```

---

## 3. Directory Topology (`shared/` + `modules/` + `app/` + `tests/`)

```text
learning-algo/
├── shared/                              # 100% Pure TS (0 Vue/DOM/Node deps) — Browser + Vitest + CF Workers
│   ├── schemas/                         # Zod v4 Single Source of Truth (app/types/game.ts re-exports z.infer)
│   │   ├── world.zod.ts                 # WorldDefinition, RuinPalette, RuneFamily, SkillAtom
│   │   ├── level.zod.ts                 # Level, Tile (sensorRune vs linkRune), ProgramBlock (getter recursion),
│   │   │                                # LocalizedText, proc1/starterProgram/sampleSolution, sealRule, legacy migrations
│   │   ├── progress.zod.ts              # Versioned Save v1 (z.partialRecord), streaks, chests, cosmetics
│   │   └── telemetry.zod.ts             # Day-1 events (level_start, level_fail, level_complete)
│   ├── ports/                           # Hexagonal Port Contracts (interfaces only, 0 vendor imports)
│   │   ├── stage.port.ts                # StagePort props/events (pure simulation state; builder overlay separate)
│   │   ├── storage.port.ts              # ProgressRepository & TelemetryRepository
│   │   └── audio.port.ts                # AudioPort (play, setVolume, mute; bus-ready)
│   └── engine/                          # Pure Functional Deterministic Simulation (no GoF class ceremony)
│       ├── ast.ts                       # ProgramBlock tree helpers, block counting, validation
│       ├── constants.ts                 # Shared VM/engine constants
│       ├── history.ts                   # Pure Undo/Redo history stack helpers
│       ├── vm.ts                        # Pure apply(state, move) -> { nextState, events } & upfront TraceFrame[]
│       ├── tiles.ts                     # TileBehaviorRegistry map (ground, switch, door, teleport, cracked)
│       ├── solver.ts                    # Bounded BFS reachability & soft-lock checker (MAX_STATES = 25_000)
│       ├── scoring.ts                   # Blocks/Steps/Time scoring -> 1-3★, Rank S/A/B/C + curated Big-O Seal eval
│       └── codegen.ts                   # AST -> { code, lineToBlockId } (FR/EN Pseudocode / Python / JS)
│                                        # (Phase 4 planned: rng.ts, generator.ts)
│
├── modules/                             # Nuxt 4 Local Port Modules (auto-registered via nuxt/kit)
│   ├── stage-renderer/                  # Registers <LogicBotStage /> (driver: 'svg' | 'pixi')
│   │   ├── index.ts
│   │   └── runtime/app/adapters/
│   │       ├── svg/SvgStage.vue         # Props-only isometric SVG ruins + Sprite Bot + --step-duration CSS var
│   │       └── pixi/PixiStage.client.vue# Phase 5+ PixiJS v8.22 (isRenderGroup, Assets bundles, full teardown)
│   ├── game-storage/                    # Injects $progressRepo & $telemetryRepo (driver: 'local' | 'vitehub')
│   │   ├── index.ts
│   │   └── runtime/app/adapters/
│   │       ├── local-storage.adapter.ts # Zod-validated .bak backup key + migration chain + SSR/QuotaExceeded guards
│   │       └── vitehub.adapter.ts       # Future cloud sync via ViteHub KV / Database
│   └── audio-engine/                    # Injects $gameAudio (driver: 'webaudio' | 'silent')
│       ├── index.ts
│       └── runtime/app/adapters/
│           ├── webaudio.adapter.ts      # Web Audio GainNode synth + ±1 semitone SFX variation
│           └── silent.adapter.ts        # No-op adapter for SSR / headless tests
│
├── app/                                 # Clean Domain Folders (no layers/1..4 fragmentation)
│   ├── components/
│   │   ├── game/                        # GameViewport, GameEditor, GameControls, ProgramBlock,
│   │   │                                # RuneMedallion, ProficiencySeal, SanctumCompanion,
│   │   │                                # TimeTravelBar, VictorySlabModal, LiveCodeDrawer,
│   │   │                                # assets/ (IsometricTile, IsometricRobot, tiles/*)
│   │   └── builder/                     # Level Builder inspector & asset preview components
│   ├── composables/                     # useGameEngine (Facade), useLocalize, useOverlayStack,
│   │   │                                # game/ (useExecution, useGameShortcuts, useElapsedTimer,
│   │   │                                #        useLevelBuilder, useLevelManager, useGrid, useRobot)
│   ├── stores/                          # game.ts (AST + TraceFrame cursor + Undo/Redo), progress.ts
│   ├── data/                            # levels.json + worlds.ts themes
│   ├── pages/                           # index.vue, play.vue, builder.vue (Phase 4: worlds.vue)
│   └── types/game.ts                    # Thin re-exports from #shared/schemas/*
│
├── tests/
│   ├── unit/                            # Fast Vitest 'unit' project (happy-dom + #shared alias)
│   ├── components/                      # Fast Vitest 'unit' project
│   ├── integration/                     # Fast Vitest 'unit' project
│   └── nuxt/                            # Vitest 'nuxt' project (defineVitestProject) for modules/* & i18n
│
└── server/                              # Added on demand via `vitehub add` when cloud sync (KV/D1) is enabled
```

---

## 4. Dual Vitest Projects & Typecheck Strategy

To keep unit tests millisecond-fast **while** giving first-class DX for testing our local Nuxt `modules/*` and `@nuxtjs/i18n`:

- **`vitest.config.ts` (`projects`)**:
  1. **`unit` project (`environment: 'happy-dom'`)**: Includes `tests/{unit,components,integration}/**/*.{test,spec}.ts` with `'~'`, `'~~'`, and **`'#shared'`** aliases.
  2. **`nuxt` project (`await defineVitestProject(...)`)**: Includes `tests/nuxt/**/*.{test,spec}.ts` in `environment: 'nuxt'` to verify `<LogicBotStage />`, `$progressRepo`, `$gameAudio`, and `@nuxtjs/i18n` inside the real Nuxt runtime.
- **Typecheck `tests/`**: Add `tsconfig.vitest.json` (or include `tests/` in CI typecheck) so type mismatches in tests are never silently ignored.

---

## 5. Patterns Used (Idiomatic Functional TS, No Class Ceremony)

- **Abstract Factory / Adapter**: Local Nuxt modules (`modules/*`) swapping `SvgStage`/`PixiStage`, `LocalStorageAdapter`/`ViteHubAdapter`, `WebAudioAdapter`/`SilentAdapter`.
- **Composite**: `ProgramBlock` AST (`COMMAND` leaf + `LOOP`, `IF_RUNE`, `P1` containers).
- **Command + Memento**: Store Undo/Redo stack (`insertBlock`, `moveBlock`, `removeBlock`) + upfront immutable `TraceFrame[]` snapshots for instant `Step Back / Step Forward` scrubbing.
- **Registry**: `TileBehaviorRegistry` map in `shared/engine/tiles.ts` (extensible for Worlds 5–10).
- **Facade**: `useGameEngine()` unifying VM playback, solver, scoring, and audio.
- **State FSM**: `IDLE → RUNNING / PAUSED / STEPPING → WIN / FAIL` + stack-based overlay manager.

---

## 6. Future ViteHub Cloud Sync (Deferred Until Needed)

Do not add empty `server/api/*` routes or `createUseFetch`/`defineUseFetchAddon` wrappers before cloud persistence exists. When ready for cloud saves / UGC sharing / telemetry:
1. Run `pnpm vitehub add kv --dry-run` / `pnpm vitehub add database --dry-run` (and `--yes`).
2. Add typed `$fetch` calls with `schema.parse()` inside `modules/game-storage/runtime/app/adapters/vitehub.adapter.ts`.
3. Flip `logicbotStorage: { driver: 'vitehub' }` in `nuxt.config.ts`.
