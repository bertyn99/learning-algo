# 003 — Add anticipation, squash & stretch, MOVE stride, and scarf follow-through

- **Status**: TODO
- **Commit**: 1477deb
- **Severity**: MEDIUM
- **Category**: Easing & duration / Physicality / Missed opportunities
- **Estimated scope**: 1 file (`app/components/game/assets/IsometricRobot.vue`), medium

## Problem

1. `action-jump` uses a symmetric 3-keyframe arc (`cubic-bezier(0.45, 0.05, 0.55, 0.95)`) with no takeoff crouch (**Anticipation**), no upward stretch (**Squash & stretch**), and no landing settle.
2. `action-move` is emitted by `actionClass` (`IsometricRobot.vue:35-39`), but has **no CSS animation**, so the robot slides rigidly across tiles.
3. `.scarf-tail` only runs its ambient `2.6s` `scarf-flutter` loop and does not react during `action-jump` or `action-move` (missing **Follow-through**).

```css
/* app/components/game/assets/IsometricRobot.vue:601-638 — current */
.action-jump .robot-motion {
  animation: robot-jump var(--step-duration, 240ms) cubic-bezier(0.45, 0.05, 0.55, 0.95);
}

.action-jump .robot-shadow {
  animation: robot-shadow-jump var(--step-duration, 240ms) cubic-bezier(0.45, 0.05, 0.55, 0.95);
}
...
@keyframes robot-jump {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-28px);
  }
}
```

## Target

Add `action-move` stride micro-hop + scarf kick, upgrade `action-jump` with anticipation crouch + mid-air stretch + landing squash, and add scarf follow-through on jump:

```css
/* target */
.action-move .robot-motion {
  animation: robot-move-stride var(--step-duration, 240ms) var(--ease-out);
}

.action-move .scarf-tail {
  animation: scarf-move-trail var(--step-duration, 240ms) var(--ease-out);
}

.action-jump .robot-motion {
  animation: robot-jump var(--step-duration, 240ms) var(--ease-out);
}

.action-jump .robot-shadow {
  animation: robot-shadow-jump var(--step-duration, 240ms) var(--ease-out);
}

.action-jump .scarf-tail {
  animation: scarf-jump-trail var(--step-duration, 240ms) var(--ease-out);
}

@keyframes robot-move-stride {
  0%,
  100% {
    transform: translateY(0) scale(1);
  }
  40% {
    transform: translateY(-3.5px) scale(0.98, 1.03);
  }
  80% {
    transform: translateY(0.5px) scale(1.03, 0.97);
  }
}

@keyframes scarf-move-trail {
  0%,
  100% {
    transform: rotate(0deg) skewY(0deg);
  }
  45% {
    transform: rotate(6deg) skewY(-3deg);
  }
}

@keyframes robot-jump {
  0% {
    transform: translateY(0) scale(1);
  }
  14% {
    transform: translateY(2px) scale(1.1, 0.88);
  }
  48% {
    transform: translateY(-26px) scale(0.92, 1.1);
  }
  84% {
    transform: translateY(2px) scale(1.08, 0.92);
  }
  100% {
    transform: translateY(0) scale(1);
  }
}

@keyframes scarf-jump-trail {
  0%,
  100% {
    transform: rotate(0deg) skewY(0deg);
  }
  45% {
    transform: rotate(-10deg) skewY(5deg);
  }
  82% {
    transform: rotate(7deg) skewY(-3deg);
  }
}
```

## Repo conventions to follow

- Depends on plan `001` (`--ease-out` token in `app/assets/css/main.css`).
- All action animations use `var(--step-duration, 240ms)` so they scale automatically with `0.5× / 1× / 2× / 4×` playback speeds.

## Steps

1. In `app/components/game/assets/IsometricRobot.vue`, add `.action-move .robot-motion`, `.action-move .scarf-tail`, and `.action-jump .scarf-tail` rules right before `.action-jump .robot-motion`.
2. Update `.action-jump .robot-motion` and `.action-jump .robot-shadow` timing functions from `cubic-bezier(0.45, 0.05, 0.55, 0.95)` to `var(--ease-out)`.
3. Replace `@keyframes robot-jump` with the 5-keyframe anticipation/stretch/squash version above, and add `@keyframes robot-move-stride`, `@keyframes scarf-move-trail`, and `@keyframes scarf-jump-trail`.

## Boundaries

- Do NOT modify SVG paths or `robotStyle` in `GameViewport.vue`.
- Do NOT touch `@media (prefers-reduced-motion: reduce)` here (plan `004` handles reduced motion for all new and existing keyframes).
- Do NOT add new dependencies.
- If a step doesn't match the code you find (drift since commit `1477deb`), STOP and report instead of improvising.

## Verification

- **Mechanical**:
  - `./node_modules/.bin/eslint app/components/game/assets/IsometricRobot.vue` → 0 errors.
  - `./node_modules/.bin/vue-tsc -p tsconfig.vitest.json --noEmit` → 0 errors.
  - `./node_modules/.bin/vitest run` → 27/27 test files pass.
- **Feel check**:
  - Open `/builder` → `Assets` → `Robot` at `3×` zoom.
  - Trigger `MOVE`: confirm a subtle stride hop (`-3.5px`) and scarf trail kick.
  - Trigger `JUMP`: in DevTools Animations panel at `10%` playback, confirm brief crouch (`14%`), stretched apex (`48%`), landing squash (`84%`), and scarf trailing down on ascent then whipping slightly on landing.
- **Done when**: `MOVE` and `JUMP` both animate with anticipation, squash & stretch, and scarf follow-through, and all checks pass.
