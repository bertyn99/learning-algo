# 004 — Preserve opacity feedback under reduced motion and pop-in mood badge

- **Status**: TODO
- **Commit**: 1477deb
- **Severity**: HIGH
- **Category**: Accessibility / Missed opportunities
- **Estimated scope**: 1 file (`app/components/game/assets/IsometricRobot.vue`), small

## Problem

1. `@media (prefers-reduced-motion: reduce)` sets `animation: none !important;` on every animated selector, stripping away non-positional state feedback (`action-light` glow flash, `pulse-slow` aura, and mood confirmation) instead of keeping gentle opacity transitions.
2. `.mood-badge` (`win`, `bonk`, `dizzy`, `confused`) appears instantaneously via `v-if="robotMood !== 'idle'"` with no entrance animation.

```css
/* app/components/game/assets/IsometricRobot.vue:730-745 — current */
@media (prefers-reduced-motion: reduce) {
  .animate-idle-breathe,
  .scarf-tail,
  .animate-pulse-slow,
  .action-jump .robot-motion,
  .action-jump .robot-shadow,
  .action-light .robot-glow-area,
  .action-turn_l .robot-motion,
  .action-turn_r .robot-motion,
  .mood-win .robot-motion,
  .mood-bonk .robot-motion,
  .mood-dizzy .robot-motion,
  .mood-confused .robot-motion {
    animation: none !important;
  }
}
```

## Target

1. Add a crisp **Pop in** entrance on `.mood-badge` (`scale(0.92)` + `opacity: 0` → `scale(1)` + `opacity: 1`, `160ms var(--ease-out)`).
2. Under `@media (prefers-reduced-motion: reduce)`:
   - Disable all positional/rotational/scale motion (`animate-idle-breathe`, `scarf-tail`, `action-move`, `action-jump`, `action-turn_l`, `action-turn_r`, `mood-* .robot-motion`, `.direction-pointer` transition).
   - Replace `action-light .robot-glow-area` with an opacity-only pulse (`robot-light-fade`) and `.mood-badge` with an opacity-only fade (`mood-badge-fade`, `160ms ease`) so state feedback remains legible without movement.

```css
/* target */
.mood-badge {
  transform-origin: 50% 10%;
  animation: mood-badge-pop 160ms var(--ease-out) both;
}

@keyframes mood-badge-pop {
  from {
    opacity: 0;
    transform: translateY(3px) scale(0.92);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes mood-badge-fade {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes robot-light-fade {
  0%,
  100% {
    opacity: 0.25;
  }
  50% {
    opacity: 0.85;
  }
}

@media (prefers-reduced-motion: reduce) {
  .animate-idle-breathe,
  .scarf-tail,
  .animate-pulse-slow,
  .action-move .robot-motion,
  .action-move .scarf-tail,
  .action-jump .robot-motion,
  .action-jump .robot-shadow,
  .action-jump .scarf-tail,
  .action-turn_l .robot-motion,
  .action-turn_r .robot-motion,
  .mood-win .robot-motion,
  .mood-bonk .robot-motion,
  .mood-dizzy .robot-motion,
  .mood-confused .robot-motion {
    animation: none !important;
  }

  .direction-pointer {
    transition: none !important;
  }

  .action-light .robot-glow-area {
    animation: robot-light-fade var(--step-duration, 240ms) ease !important;
  }

  .mood-badge {
    animation: mood-badge-fade 160ms ease both !important;
  }
}
```

## Repo conventions to follow

- Depends on plans `001` (`--ease-out`), `002` (`.direction-pointer`), and `003` (`.action-move`, `.scarf-tail` action rules).
- Uses `scale(0.92)` (never `scale(0)`) for the badge pop-in per `AUDIT.md §3`.

## Steps

1. In `app/components/game/assets/IsometricRobot.vue`, add `.mood-badge`, `@keyframes mood-badge-pop`, `@keyframes mood-badge-fade`, and `@keyframes robot-light-fade` right before `@media (prefers-reduced-motion: reduce)`.
2. Replace the `@media (prefers-reduced-motion: reduce)` block with the target block above.

## Boundaries

- Do NOT modify any SVG markup in `IsometricRobot.vue`.
- Do NOT add new dependencies.
- If a step doesn't match the code you find (drift since commit `1477deb`), STOP and report instead of improvising.

## Verification

- **Mechanical**:
  - `./node_modules/.bin/eslint app/components/game/assets/IsometricRobot.vue` → 0 errors.
  - `./node_modules/.bin/vue-tsc -p tsconfig.vitest.json --noEmit` → 0 errors.
  - `./node_modules/.bin/vitest run` → 27/27 test files pass.
- **Feel check**:
  - Open `/builder` → `Assets` → `Robot` at `3×` zoom.
  - Toggle `Mood` between `IDLE` and `WIN` / `BONK` / `DIZZY` / `CONFUSED`: confirm the badge pops in smoothly from `scale(0.92)`.
  - In DevTools Rendering panel, enable `prefers-reduced-motion: reduce`: confirm idle breathing, scarf flutter, jump/turn/move transforms, and bonk/win body shakes stop, while `LIGHT` still pulses opacity and mood badges still fade in cleanly.
- **Done when**: Mood badges pop in smoothly under normal motion, reduced motion drops all movement while preserving opacity feedback, and all checks pass.
