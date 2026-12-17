# 002 — Fix robot turn physicality and animate ground direction pointer

- **Status**: TODO
- **Commit**: 1477deb
- **Severity**: HIGH
- **Category**: Physicality & origin / Interruptibility
- **Estimated scope**: 1 file (`app/components/game/assets/IsometricRobot.vue`), small

## Problem

1. `.robot-body` transitions `transform` with `0.2s cubic-bezier(0.34, 1.56, 0.64, 1)`. When toggling `-scale-x-100` (turning between `E↔S` or `N↔W`), the sprite squishes flat through `scaleX(0)` (violating physicality) and takes a hardcoded `200ms` even when the engine runs at `4×` speed (`--step-duration` < 100ms), causing non-interruptible lag on rapid turns.
2. The isometric ground ring direction pointer (`<g :transform="translate(32, 16) rotate(${indicatorRotation})">`) snaps instantaneously with no rotation transition, losing spatial continuity when turning.

```css
/* app/components/game/assets/IsometricRobot.vue:551-554 — current */
.robot-body {
  transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
  transform-origin: 50% 85%;
}
```

```html
<!-- app/components/game/assets/IsometricRobot.vue:73 — current -->
        <g :transform="`translate(32, 16) rotate(${indicatorRotation})`">
```

## Target

1. Remove the `transition` on `.robot-body` so `-scale-x-100` flips cleanly without passing through `scaleX(0)`. Keep `transform-origin: 50% 85%`.
2. Upgrade `robot-turn-bounce` to use `var(--ease-out)` with a crisp **Anticipation + Squash & stretch** settle (`scale(1.08, 0.92)` → `scale(0.97, 1.03)` → `scale(1)`).
3. Add a CSS class `.direction-pointer` on the ground ring `<g>` with `transition: transform 150ms var(--ease-out)` using CSS `transform: translate(32px, 16px) rotate(...)` so turns smoothly rotate the pointer on the isometric plane.

```css
/* target */
.robot-body {
  transform-origin: 50% 85%;
}

.direction-pointer {
  transition: transform 150ms var(--ease-out);
}

.action-turn_l .robot-motion,
.action-turn_r .robot-motion {
  animation: robot-turn-bounce var(--step-duration, 240ms) var(--ease-out);
}

@keyframes robot-turn-bounce {
  0% {
    transform: translateY(0) scale(1);
  }
  30% {
    transform: translateY(2px) scale(1.08, 0.92);
  }
  68% {
    transform: translateY(-1.5px) scale(0.97, 1.03);
  }
  100% {
    transform: translateY(0) scale(1);
  }
}
```

```html
<!-- target -->
        <g
          class="direction-pointer"
          :style="{ transform: `translate(32px, 16px) rotate(${indicatorRotation}deg)` }"
        >
```

## Repo conventions to follow

- Depends on plan `001` (`--ease-out` token in `app/assets/css/main.css`).
- ESLint (`@antfu/eslint-config`) enforces multi-line attributes when an element has >1 attribute (`vue/max-attributes-per-line`).

## Steps

1. In `app/components/game/assets/IsometricRobot.vue:73`, replace `:transform="\`translate(32, 16) rotate(${indicatorRotation})\`"` with `class="direction-pointer"` and `:style="{ transform: \`translate(32px, 16px) rotate(${indicatorRotation}deg)\` }"`.
2. In `app/components/game/assets/IsometricRobot.vue:551-554`, remove `transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);` from `.robot-body` and add `.direction-pointer { transition: transform 150ms var(--ease-out); }`.
3. In `app/components/game/assets/IsometricRobot.vue:613-616` and `655-665`, update `.action-turn_l .robot-motion, .action-turn_r .robot-motion` and `@keyframes robot-turn-bounce` to the target code above.

## Boundaries

- Do NOT modify any SVG geometry paths for the robot body, head, or scarf.
- Do NOT touch `robot-jump` or `prefers-reduced-motion` (covered by plans `003` and `004`).
- Do NOT add new dependencies.
- If a step doesn't match the code you find (drift since commit `1477deb`), STOP and report instead of improvising.

## Verification

- **Mechanical**:
  - `./node_modules/.bin/eslint app/components/game/assets/IsometricRobot.vue` → 0 errors.
  - `./node_modules/.bin/vue-tsc -p tsconfig.vitest.json --noEmit` → 0 errors.
  - `./node_modules/.bin/vitest run` → 27/27 test files pass.
- **Feel check**:
  - Open `/builder` → `Assets` → `Robot` at `3×` zoom.
  - Rapidly click `N → E → S → W → E`: confirm the robot never flattens into a thin vertical line (`scaleX(0)`) and the ground arrow smoothly rotates to each direction.
  - Click `TURN_L` and `TURN_R` actions: confirm a crisp squash-and-settle bounce.
- **Done when**: `.robot-body` has no `scaleX` transition, `.direction-pointer` rotates smoothly in `150ms var(--ease-out)`, and all checks pass.
