# 008 — Layer Robot behind Crystal Goal Lamp on goal tiles

- **Status**: DONE
- **Commit**: 1477deb
- **Severity**: HIGH
- **Category**: Spatial consistency & isometric depth layering
- **Estimated scope**: 2 files (`app/components/game/GameViewport.vue`, `app/components/game/assets/IsometricTile.vue`)

## Problem

When the robot stands on a `GOAL` tile in `GameViewport.vue`, `TileGoalBeacon` is rendered inside `.tile-container` (`zIndex: (x + y) * 10 + height`), while `.robot-container` sits at `zIndex: (x + y) * 10 + height + 5` at the exact same center point. As a result, the robot renders **in front of** the crystal lamp and completely obscures the pedestal and crystal.

```ts
// app/components/game/GameViewport.vue:174-196 — current
function getTileStyle(tile: Tile) {
  const { isoX, isoY } = getIsoPos(tile.x, tile.y, 0);
  return {
    transform: `translate(${isoX}px, ${isoY}px)`,
    zIndex: Math.round((tile.x + tile.y) * 10 + tile.height),
  };
}

const robotStyle = computed(() => {
  if (!level.value) return {};

  const currentTile = level.value.layout.find(
    (t) => t.x === props.robot.x && t.y === props.robot.y,
  );
  const height = currentTile?.height || 0;

  const { isoX, isoY } = getIsoPos(props.robot.x, props.robot.y, height);

  return {
    transform: `translate(${isoX + TILE_WIDTH / 2}px, ${isoY + TILE_HEIGHT / 2}px)`,
    zIndex: Math.round((props.robot.x + props.robot.y) * 10 + height + 5),
    transition: `transform ${stepAnimMs.value}ms var(--ease-in-out)`,
  };
});
```

## Target

1. **Dedicated foreground beacon layer in `GameViewport.vue`**:
   - Add an optional `hideGoalBeacon?: boolean` prop (default `false`) to `IsometricTile.vue` so standalone previews (`AssetShowcase.vue`) keep rendering `TileGoalBeacon` inline, while `GameViewport.vue` passes `:hide-goal-beacon="true"`.
   - In `GameViewport.vue`, widen the depth stride from `* 10` to `* 20` so tall tiles never collide with closer rows:
     - Tile: `zIndex: Math.round((tile.x + tile.y) * 20 + tile.height)`
     - Robot: `zIndex: Math.round((props.robot.x + props.robot.y) * 20 + height + 6)`
     - Goal Beacon overlay: `zIndex: Math.round((tile.x + tile.y) * 20 + tile.height + 9)`
   - Render a foreground `<div v-for="tile in goalTiles" ...>` layer in `GameViewport.vue` containing `<TileGoalBeacon>` positioned at the tile's top surface (`translate(${isoX}px, ${isoY}px)` where `getIsoPos(tile.x, tile.y, tile.height)` already applies the height lift).
2. **Subtle behind-lamp stance offset on `GOAL` tiles**:
   - In `robotStyle`, when `isGoalCell(props.robot.x, props.robot.y)` is `true`, shift the robot `6px` up (`isoY + TILE_HEIGHT / 2 - 6`) so the robot's head, glowing eyes, and scarf are clearly visible standing directly **behind** the crystal lamp while the pedestal and crystal shine cleanly in front.

## Repo conventions to follow

- `TileGoalBeacon.vue` lives in `app/components/game/assets/TileGoalBeacon.vue` and takes `:world-id`, `:visuals`, and `:is-lit`.
- `getWorldTileVisuals(worldId)` lives in `app/composables/game/useWorldTileVisuals.ts` (same helper `IsometricTile.vue` uses).
- `robotStyle` uses `transition: transform ${stepAnimMs.value}ms var(--ease-in-out)` from Plan `001`.

## Steps

1. Update `app/components/game/assets/IsometricTile.vue`:
   - Add `hideGoalBeacon?: boolean` (default `false`) to `defineProps`.
   - Change `<TileGoalBeacon v-if="isGoal" ... />` (`L689-694`) to `v-if="isGoal && !hideGoalBeacon"`.
2. Update `app/components/game/GameViewport.vue`:
   - Import `TileGoalBeacon` from `'./assets/TileGoalBeacon.vue'` and `getWorldTileVisuals` from `'~/composables/game/useWorldTileVisuals'`.
   - Add `const worldVisuals = computed(() => getWorldTileVisuals(theme.value.id))` and `const goalTiles = computed(() => sortedTiles.value.filter(tile => isGoalCell(tile.x, tile.y)))`.
   - Update `getTileStyle` to use `* 20` z-index stride.
   - Add `getGoalBeaconStyle(tile: Tile)` using `getIsoPos(tile.x, tile.y, tile.height)` and `zIndex: Math.round((tile.x + tile.y) * 20 + tile.height + 9)`.
   - Update `robotStyle` to use `* 20 + height + 6` and apply `const goalBackOffsetY = isGoalCell(props.robot.x, props.robot.y) ? -6 : 0` to `translate(...)`.
   - Pass `:hide-goal-beacon="true"` to `<IsometricTile>` (`L265-277`).
   - Render the foreground `goalTiles` loop right after the robot container (or alongside tiles; z-index orders them accurately in the shared stacking context):
     ```html
     <div
       v-for="tile in goalTiles"
       :key="`beacon-${tile.x}-${tile.y}`"
       class="absolute tile-container pointer-events-none"
       :style="getGoalBeaconStyle(tile)"
     >
       <TileGoalBeacon
         :world-id="theme.id"
         :visuals="worldVisuals"
         :is-lit="isGoalLit(tile.x, tile.y)"
       />
     </div>
     ```

## Boundaries

- Do NOT modify `TileGoalBeacon.vue` artwork or `AssetShowcase.vue`.
- Do NOT alter `IsometricRobot.vue` animations.
- Do NOT change tile click hitboxes (`pointer-events-none` on the beacon overlay ensures builder/stage tile clicks stay unaffected).

## Verification

- **Mechanical**:
  - `PATH="/home/bertyn/.local/bin:/home/bertyn/.local/share/fnm/node-versions/v24.22.1/installation/bin:$PATH" NUXT_TELEMETRY_DISABLED=1 ./node_modules/.bin/eslint app/components/game/GameViewport.vue app/components/game/assets/IsometricTile.vue` → 0 errors.
  - `PATH="/home/bertyn/.local/bin:/home/bertyn/.local/share/fnm/node-versions/v24.22.1/installation/bin:$PATH" NUXT_TELEMETRY_DISABLED=1 ./node_modules/.bin/vue-tsc -p tsconfig.vitest.json --noEmit` → 0 errors.
  - `PATH="/home/bertyn/.local/bin:/home/bertyn/.local/share/fnm/node-versions/v24.22.1/installation/bin:$PATH" NUXT_TELEMETRY_DISABLED=1 ./node_modules/.bin/vitest run tests/components/GameViewport.test.ts` (or full component suite) → all tests pass.
- **Feel check**:
  - On `http://localhost:3001/play` Level 1, move the robot onto the crystal goal tile (`AVANCER`, `AVANCER`): confirm the crystal pedestal and gem render cleanly **in front of** the robot while the robot stands visibly behind it, and confirm the smooth `--ease-in-out` transition onto/off the goal tile.
  - On `http://localhost:3001/builder` (`Assets → Balise cristal`), confirm the standalone tile preview still displays `TileGoalBeacon` normally.
- **Done when**: Robot never clips in front of the crystal lamp on any goal tile, and builder previews remain intact.
