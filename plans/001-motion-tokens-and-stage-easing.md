# 001 — Add shared motion easing tokens and upgrade stage robot movement

- **Status**: TODO
- **Commit**: 1477deb
- **Severity**: MEDIUM
- **Category**: Cohesion & tokens / Easing & duration
- **Estimated scope**: 2 files (`app/assets/css/main.css`, `app/components/game/GameViewport.vue`), small

## Problem

Motion curves across the robot and stage are hardcoded inline (`ease-in-out`, `ease-out`, `cubic-bezier(0.34, 1.56, 0.64, 1)`, `cubic-bezier(0.45, 0.05, 0.55, 0.95)`) instead of using shared CSS custom properties. In addition, `GameViewport.vue` uses built-in CSS `ease-in-out` for robot tile-to-tile translation, which is too weak for deliberate on-screen movement.

```css
/* app/assets/css/main.css:117-120 — current (no motion tokens in :root) */
:root {
  --ui-primary: var(--color-mint-300);
  --ui-secondary: var(--color-violet-400);
  --ui-neutral: var(--color-stone-800);
```

```ts
// app/components/game/GameViewport.vue:191-195 — current
  return {
    transform: `translate(${isoX + TILE_WIDTH / 2}px, ${isoY + TILE_HEIGHT / 2}px)`,
    zIndex: Math.round((props.robot.x + props.robot.y) * 10 + height + 5),
    transition: `transform ${stepAnimMs.value}ms ease-in-out`,
  }
```

## Target

Define shared easing tokens in `:root` inside `app/assets/css/main.css`:

```css
:root {
  --ui-primary: var(--color-mint-300);
  --ui-secondary: var(--color-violet-400);
  --ui-neutral: var(--color-stone-800);

  /* Motion easing tokens */
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
  --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
}
```

Update `robotStyle` in `app/components/game/GameViewport.vue` to use `var(--ease-in-out)`:

```ts
  return {
    transform: `translate(${isoX + TILE_WIDTH / 2}px, ${isoY + TILE_HEIGHT / 2}px)`,
    zIndex: Math.round((props.robot.x + props.robot.y) * 10 + height + 5),
    transition: `transform ${stepAnimMs.value}ms var(--ease-in-out)`,
  }
```

## Repo conventions to follow

- Global CSS custom properties live in `:root` inside `app/assets/css/main.css` (lines 117–120), right below `@theme static`.
- `GameViewport.vue` computes `robotStyle` inline as a `computed()` returning a style object (lines 182–196).

## Steps

1. In `app/assets/css/main.css`, add `--ease-out: cubic-bezier(0.23, 1, 0.32, 1);`, `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);`, and `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);` inside `:root`.
2. In `app/components/game/GameViewport.vue:194`, replace `ease-in-out` with `var(--ease-in-out)`.

## Boundaries

- Do NOT modify any color or font tokens in `app/assets/css/main.css`.
- Do NOT touch `IsometricRobot.vue` in this plan (covered by plans `002`–`004`).
- Do NOT add new dependencies.
- If a step doesn't match the code you find (drift since commit `1477deb`), STOP and report instead of improvising.

## Verification

- **Mechanical**:
  - `pnpm lint` (or `./node_modules/.bin/eslint app/components/game/GameViewport.vue`) → 0 errors.
  - `./node_modules/.bin/vue-tsc -p tsconfig.vitest.json --noEmit` → 0 errors.
  - `./node_modules/.bin/vitest run` → 27/27 test files pass.
- **Feel check**:
  - Open `/play` and run a level with 3+ `MOVE` commands at `1×` and `2×` speed.
  - Confirm tile-to-tile movement accelerates briskly and settles crisply on each tile center without feeling floaty.
- **Done when**: Shared `--ease-out`, `--ease-in-out`, and `--ease-drawer` tokens exist in `main.css`, `GameViewport.vue` uses `var(--ease-in-out)`, and all checks pass.
