# Algorune

An educational visual programming puzzle game built with **Nuxt 4**, **Nuxt UI v4**, **Pinia**, and **Tailwind CSS**. Guide the **Sprite Bot** across isometric bioluminescent monolith ruins by assembling carved algorithmic runes (`MOVE`, `TURN_L`, `TURN_R`, `JUMP`, `LIGHT`, `LOOP`, `IF_RUNE`, `PROC 1`) to ignite crystal beacons.

## Key Features

- **4 Ruin Worlds**: *Abyssal Sanctum*, *Ember Forge*, *Astral Observatory*, and *Sunken Jade Temple* — each with bespoke isometric SVG tiles, cel-shaded Sprite Bot animations, and world-reactive accents.
- **Visual Rune Programming**: Drag-and-drop or tap-to-insert carved stone command chips with `LOOP` (1–9 iterations), `IF_RUNE` conditionals (`○ △ ◇ ⬡`), `PROC 1` procedures/recursion, and Undo/Redo history.
- **Two `/play` Views**: Clean **Normal View** and a full-bleed **Fullscreen HUD** with floating command dock.
- **Time-Travel Step Debugger**: Deterministic upfront execution trace allowing instant `Step Back` / `Step Forward` scrubbing and `0.5×`–`4×` playback speeds.
- **Sanctum Companion**: Unified bioluminescent guide showing level objectives, friendly FR/EN error diagnostics, and progressive hints after consecutive fails.
- **Live Code Drawer & Big-O Seals**: Synchronized **Pseudocode / Python / JavaScript** view plus **Victory Slab** scoring (`1–3★`, `S/A/B/C` rank, and curated `O(1)` / `O(log n)` / `O(n)` / `O(n²)` Proficiency Seals).
- **Level Builder & Asset Inspector (`/builder`)**: Create custom isometric levels, inspect every tile/robot/medallion asset across all 4 worlds, and test solvability.
- **Bilingual (FR / EN)**: Full French and English interface via `@nuxtjs/i18n`.

## Quick Start

### Prerequisites

- **Node.js** 24+ (or 20+)
- **pnpm** 10.23.0 (`pnpm only`)

### Installation

```bash
git clone <repository-url>
cd learning-algo
pnpm install
```

### Development

```bash
pnpm dev
```

The app will be available at `http://localhost:3000`.

### Production Build

```bash
pnpm build
pnpm preview
```

## Documentation

- **[User Guide](./docs/USER_GUIDE.md)** — How to play, commands, shortcuts, and builder guide
- **[Architecture Documentation](./docs/ARCHITECTURE.md)** — Hexagonal Nuxt 4.7 + ViteHub + `shared/` engine blueprint
- **[Art Direction](./docs/ART_DIRECTION.md)** — Mystic Bioluminescent Monolith Ruins visual bible
- **[UI Guidelines](./docs/UI_GUIDELINES.md)** — Color tokens, typography, carved-stone geometry, and motion rules
- **[Game Design Plan](./docs/GAME_DESIGN_PLAN.md)** — Progression, DDA curve, scoring, and roadmap

## Tech Stack

- **Framework**: [Nuxt 4](https://nuxt.com/) (`4.7.1`) + [Nitro v3](https://nitro.build/) + [ViteHub](https://vite-hub.dev/) (`cloudflare`)
- **UI Library**: [Nuxt UI v4](https://ui.nuxt.com/) + [Tailwind CSS](https://tailwindcss.com/)
- **State Management**: [Pinia](https://pinia.vuejs.org/)
- **Validation & Schemas**: [Zod v4](https://zod.dev/) (`shared/schemas/`)
- **Utilities**: [VueUse](https://vueuse.org/), [vue-draggable-plus](https://github.com/Alfred-Skyblue/vue-draggable-plus)
- **Toolchain**: `tsrs` (TypeScript 7.1), `oxlint`, `oxfmt`, `vitest`

## Project Structure

```text
├── shared/                    # Pure TypeScript (0 Vue/DOM deps)
│   ├── engine/                # Deterministic VM, AST, solver, scoring, codegen, tiles, history
│   ├── ports/                 # Hexagonal port interfaces (stage, storage, audio)
│   └── schemas/               # Zod v4 schemas (level, world, progress, telemetry)
├── modules/                   # Local Nuxt 4 port modules
│   ├── stage-renderer/        # <LogicBotStage /> (SVG driver)
│   ├── game-storage/          # $progressRepo & $telemetryRepo
│   └── audio-engine/          # $gameAudio (Web Audio synth / silent)
├── app/
│   ├── components/
│   │   ├── game/              # GameViewport, GameEditor, GameControls, ProgramBlock,
│   │   │                    # RuneMedallion, ProficiencySeal, SanctumCompanion,
│   │   │                    # TimeTravelBar, VictorySlabModal, LiveCodeDrawer, assets/
│   │   └── builder/           # Level builder & asset inspector components
│   ├── composables/           # useGameEngine, useLocalize, useOverlayStack, game/*
│   ├── stores/                # Pinia stores (game.ts, progress.ts)
│   ├── data/                  # levels.json & worlds.ts
│   ├── types/                 # Re-exports from #shared/schemas/*
│   └── pages/                 # index.vue, play.vue, builder.vue
└── tests/                     # unit/, components/, integration/, nuxt/
```

## Available Scripts

```bash
pnpm dev             # Start dev server
pnpm build           # Production build
pnpm preview         # Preview production build
pnpm lint            # Run Oxlint
pnpm format          # Format with Oxfmt
pnpm format:check    # Check formatting with Oxfmt
pnpm typecheck       # Run tsrs typecheck
pnpm test            # Run Vitest suite
pnpm test:ui         # Open Vitest UI
pnpm test:coverage   # Run tests with coverage
```

## License

This project is private and not licensed for public use.
