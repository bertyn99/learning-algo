# Algorune — World-to-Level Sync Contract & Design Rules

This guide keeps every handcrafted level in [levels.json](file:///home/bertyn/projets/yggdraz/learning-algo/app/data/levels.json) and generated Daily Ruin Trial synchronized with [ART_DIRECTION.md](./ART_DIRECTION.md), [WORLD_AND_LEVEL_BLUEPRINT.md](./WORLD_AND_LEVEL_BLUEPRINT.md), and the 7 world palettes in [worlds.ts](file:///home/bertyn/projets/yggdraz/learning-algo/app/data/worlds.ts).

## 1. Sawtooth Grid Sizing (`X.1 → X.6`)

Schema ceiling is **`40×40`** ([level.zod.ts](file:///home/bertyn/projets/yggdraz/learning-algo/shared/schemas/level.zod.ts)). Do not grow levels linearly—reset size at the start of every world (`X.1`):

| Slot            | Target Grid       | Role                                                                                  |
| :-------------- | :---------------- | :------------------------------------------------------------------------------------ |
| **X.1**         | `5×3` – `7×4`     | Concept intro, zero distractions, 100% clear flow.                                    |
| **X.2 – X.3**   | `7×5` – `9×6`     | Spatial twist combining the new rune with 1 prior concept.                            |
| **X.4 – X.5**   | `9×6` – `24×20`   | Multi-path arena (2–3 valid strategies: safe `1★` road vs. shortcut/`Big-O` express). |
| **X.6 & M1–M4** | `14×10` – `40×40` | Finale combining branching roads and/or walkable `floor: 1` `cutaway: true` bridges.  |

> **Step-limit guidance:** Because `MAX_STEPS = 250` and `MAX_WHILE_ITERATIONS = 100` in [vm.ts](file:///home/bertyn/projets/yggdraz/learning-algo/shared/engine/vm.ts), cap playable straight legs on single-`WHILE` roads comfortably below 90 tiles. The `16×9`–`22×14` band is the readability & pacing sweet spot for multi-road capstones like `M4`.

## 2. Topology & Visual Separation Rules

- **Multi-path over single corridor:** Use single-floor multi-road layouts (`lanes` / `islands`) when glyph/branch readability is paramount (`W2`, `W3`, `W4`), 2-floor cutaways (`floor: 0 | 1`, `cutaway: true`) for vertical `JUMP` / `PROC 1(n)` puzzles (`W1`, `W6`), and **both** on capstone arenas (`1.6`, `3.6`, `6.6`, `M4`).
- **Dark-world silhouette separation:** In `astral-observatory` and `masters-sanctum`, never cluster 2+ adjacent opaque `f1` (`height >= 2`, non-cutaway) blocks behind a goal beacon or exit (`[-1,0]`, `[0,-1]`, `[-1,-1]`). Enforced automatically by `findGoalBackdropViolations` in [levels-validation.test.ts](file:///home/bertyn/projets/yggdraz/learning-algo/tests/unit/engine/levels-validation.test.ts).
- **Cutaway deck clarity:** `floor: 1` bridges crossing walkable `floor: 0` tiles must use `cutaway: true` with `height: 3` so underside arches stay translucent while the upper bridge deck stays crisp and rim-lit.
- **No dead filler:** Every non-void tile must be reachable from `start` in both the base layout and every `oracleCases[]` override. Enforced by `findUnreachableTiles`.
- **Colorblind-safe redundancy:** Always pair colored cues with distinct geometric `sensorRune` glyphs (`○`, `△`, `◇`, `⬡`). Note that [tileVisuals.ts](file:///home/bertyn/projets/yggdraz/learning-algo/app/components/game/assets/tiles/tileVisuals.ts) intentionally uses high-contrast 4-hue CVD colors (`circle: #F87171`, `triangle: #38BDF8`, `diamond: #34D399`, `hexagon: #FBBF24`) alongside the grimoire shapes.

## 3. World-by-World Signature Contract

| World                   | Accent                | Signature Mechanics & Spatial Feel                                                                                   |
| :---------------------- | :-------------------- | :------------------------------------------------------------------------------------------------------------------- |
| `01 abyssal-sanctum`    | `#8CE5C6`             | Clean L-paths, `JUMP` ledges (`h0→h1→h2`), `switch ↔ door` gates, cutaway intro (`1.6`).                             |
| `02 ember-forge`        | `#F59E0B`             | Symmetrical 2–4 lane basalt terraces + `cracked` slabs (no backtracking).                                            |
| `03 astral-observatory` | `#C084FC` / `#38BDF8` | Fragmented islands linked by `teleport` pads + `sensorRune` + `exact_state` Eclipse lamps.                           |
| `04 sunken-jade`        | `#34D399` / `#E9C46A` | `shard` pickups, `threshold_gate` doors, variable-length Oracle corridors (`O(n)`).                                  |
| `05 echo-caverns`       | `#FB7185` / `#2DD4BF` | `echo_monolith` + `whisper_gate` arenas and `O(1)` voice/cipher shortcuts.                                           |
| `06 runestone-citadel`  | `#FBBF24` / `#E0F2FE` | Repeating 3–5 lane monuments, multi-path forks (`6.4`), walkable 2-floor cutaway bridges (`6.6`).                    |
| `07 masters-sanctum`    | `#A78BFA` / `#E0F2FE` | Starlit-obsidian floating terraces, `probeMode: true` (`O(log n)` in `M2`), spacious 3-road + cutaway finale (`M4`). |

## 4. Verification Checklist

1. **Automated CI (`levels-validation.test.ts`):** `validateTwoFloorVisibility`, `findGoalBackdropViolations`, `findUnreachableTiles`, tight bounding box, link/goal integrity, hint coordinates, `antiHardcodeProgram`, and Pareto-separated `sampleSolutions`.
2. **Visual 3-distance check:** Native `/play` viewport across all 4 camera angles (`0°`, `90°`, `180°`, `270°`), overview zoom-out silhouette check, and with the program drawer expanded.

## 5. Admin Campaign Level Builder (`ADMIN_BUILDER_LEVEL`)

Campaign levels can be inspected, edited visually, and validated directly inside `/builder` when the server is launched with:

```bash
ADMIN_BUILDER_LEVEL=1 pnpm dev
# or ADMIN_BUILDER_LEVEL=true (also supported in .env or via NUXT_ADMIN_BUILDER_LEVEL)
```

When disabled (default), `GET /api/admin/builder-status` returns `{ enabled: false }` and the admin panel stays hidden. When enabled:

- **Grouped Level Selector (`AdminLevelPanel.vue`):** Select any of the 40 campaign levels across the 7 worlds; loads a deep-cloned copy into `useLevelBuilder.loadLevel()` without mutating `app/data/levels.json` (resets stale optional keys cleanly).
- **Visual Editing Tools:** Full carving toolbar, `resizeGrid()` up to `40×40` (preserving `floor: 1` tiles), and tile inspector toggles for `decorative` (non-walkable architectural ruin framing) and `cutaway` (translucent `floor: 1` arch bridge).
- **Live Rule & Complexity Validator (`shared/engine/levelValidator.ts`):** Reuses the same `findGoalBackdropViolations`, `findUnreachableTiles`, and `validateTwoFloorVisibility` checks as CI, plus schema, link integrity, `antiHardcodeProgram`, surface ratio, budgets, and per-solution complexity/Big-O reports.
- **Daily · Black-Box Previewer:** Preview any `(date, salt)` combination across the 3 procedural modes (`reverse_replay`, `veiled_sanctum`, `echo_probe`) with live weighted probability badges; switching back to a campaign level automatically syncs the selector and clears stale probability badges.
- **Test & Export:** Test edits in `/play?custom=1` or copy the updated level via the JSON modal.

## 6. Daily Ruin Trial & Reverse / Black-Box Modes (`shared/engine/daily.ts`)

- **Stateless Per-User Weighted Roll:** `rollDailyMode(dateKey, salt)` uses a SplitMix64 PRNG and a 7-day rolling cooldown decay over base weights `45 / 32 / 23` (`reverse_replay` / `veiled_sanctum` / `echo_probe`). Both `/worlds` and `/play?mode=daily` call `progressStore.ensureDailySalt()` so they always agree on the day's mode.
- **3 Constructive Templates:**
  - `reverse_replay`: Sensor-rune corridor (`IF_RUNE` / `IF_ELSE`) with two visible Echoes and one hidden Echo.
  - `veiled_sanctum`: Veiled starting value + `threshold_gate` (`minShards: 1` so corridor shards are mechanically required).
  - `echo_probe`: Extended `probeMode: true` (`probeKind: "threshold_test"`) on a veiled `whisper_gate`.
- **Isolated Free Probing (`useGhostReplay.ts`):** Ghost replays run on a read-only overlay with a bounded 12-entry `traceCache`, `useTimeoutFn` timers, and read-only `computed()` refs. Free `Sonder` probes log results in `BlackBoxBar` without mutating `store.dynamicSensorWords`, DDA counters, or streaks.
- **Progressive DDA (`shared/engine/dda.ts`):** Campaign levels use `2/2/2/null` thresholds; Black-Box levels use `2` (debugger), `3` (hints & glyph highlight), and `4` (unveil hidden description in both `BlackBoxBar` and `SanctumCompanion`).
- **Session Routing & Drafts:** `useGameStore().loadLevel()` accepts an explicit `sessionMode` (`campaign | custom | daily`) so `/play?mode=daily` displays `DÉFI`/`DAILY` badges and localized page titles. Daily program drafts persist under `daily:YYYY-MM-DD` and auto-prune to the 7 most recent days in `useProgramDrafts.ts`.
