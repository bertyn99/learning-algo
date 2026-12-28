# 016 — Add interruptible crossfade transition to LumenAvatar facial expressions

- **Status**: DONE
- **Commit**: 5531e5c
- **Severity**: LOW
- **Category**: Interruptibility + Cohesion & tokens
- **Estimated scope**: 1 file (`app/components/game/LumenAvatar.vue`), ~35 lines

## Problem

In `app/components/game/LumenAvatar.vue:49-144`, Lumen's 6 facial expressions (`celebrate`, `swirl`, `spark`, `thinking`, `curious`, `idle`) switch via raw `v-if` / `v-else-if` `<template>` blocks:

```html
<!-- app/components/game/LumenAvatar.vue:49-51 — current -->
<!-- Celebrate Crescent Eyes -->
<template v-if="props.expression === 'celebrate'">
  <path ... />
</template>
<template v-else-if="props.expression === 'swirl'">
```

When the player steps through Lumen's tutorial (`curious → idle → thinking → spark → celebrate`) or runs/fails a program, Lumen's eyes snap instantaneously in a single frame with zero continuity.

## Target

Wrap the expression SVG groups in a keyed `<Transition name="lumen-face" mode="out-in">` with a fast, interruptible `140ms var(--ease-out)` enter / `100ms var(--ease-out)` leave crossfade + subtle scale (`scale(0.94)` → `scale(1)` around SVG center `24px 25px`), dropping scale under `prefers-reduced-motion: reduce`:

```html
<!-- app/components/game/LumenAvatar.vue — target -->
<Transition name="lumen-face" mode="out-in">
  <g v-if="props.expression === 'celebrate'" key="celebrate" class="lumen-face-group">
    ...
  </g>
  <g v-else-if="props.expression === 'swirl'" key="swirl" class="lumen-face-group">
    ...
  </g>
  <g v-else-if="props.expression === 'spark'" key="spark" class="lumen-face-group">
    ...
  </g>
  <g v-else-if="props.expression === 'thinking'" key="thinking" class="lumen-face-group">
    ...
  </g>
  <g v-else :key="props.expression" class="lumen-face-group">
    ...
  </g>
</Transition>
```

```css
/* app/components/game/LumenAvatar.vue — target */
.lumen-face-group {
  transform-origin: 24px 25px;
}

.lumen-face-enter-active {
  transition:
    opacity 140ms var(--ease-out),
    transform 140ms var(--ease-out);
}

.lumen-face-leave-active {
  transition:
    opacity 100ms var(--ease-out),
    transform 100ms var(--ease-out);
}

.lumen-face-enter-from,
.lumen-face-leave-to {
  opacity: 0;
  transform: scale(0.94);
}

@media (prefers-reduced-motion: reduce) {
  .lumen-face-enter-active,
  .lumen-face-leave-active {
    transition: opacity 120ms ease;
  }

  .lumen-face-enter-from,
  .lumen-face-leave-to {
    transform: none;
  }
}
```

Also add smooth `stroke` / `fill` transitions (`180ms ease`) to the wisp teardrop body (`:41-47`) and inner glow (`:38`) so accent color shifts (`#A78BFA` → `#8CE5C6` → `#38BDF8` → `#FBBF24`) glide alongside the eye swap instead of flashing harshly.

## Repo conventions to follow

- Uses `--ease-out` (`cubic-bezier(0.23, 1, 0.32, 1)`) from `app/assets/css/main.css:123`.
- Keeps `scale(0.94)` (never `scale(0)`), matching `AUDIT.md` Section 3 (Physicality & origin) and `mode="out-in"` to prevent double-exposed overlapping SVG strokes (matching `AUDIT.md` Section 7).

## Steps

1. In `app/components/game/LumenAvatar.vue:38-47`, add `class="wisp-glow"` to `<circle cx="24" cy="24" r="11" ... />` and `class="wisp-core"` to the teardrop `<path ... />`.
2. In `app/components/game/LumenAvatar.vue:49-144`, wrap the 5 conditional expression branches inside `<Transition name="lumen-face" mode="out-in">`, replacing each `<template v-if/v-else-if/v-else>` with `<g ... key="..." class="lumen-face-group">` (`:key="props.expression"` on the final `v-else` branch so `idle ↔ curious` also transitions cleanly).
3. In `<style scoped>` of `app/components/game/LumenAvatar.vue`, add `.wisp-glow` / `.wisp-core` color transitions (`transition: fill 180ms ease, stroke 180ms ease;`), `.lumen-face-group`, `.lumen-face-*` transition classes, and the `@media (prefers-reduced-motion: reduce)` opacity-only override from **Target**.

## Boundaries

- Do NOT alter the SVG `viewBox`, path coordinates, or `LumenExpression` union type.
- Do NOT touch `SanctumCompanion.vue` or `CompanionTourOverlay.vue`.
- Do NOT add new dependencies.

## Verification

- **Mechanical**:
  ```bash
  export PATH="/home/bertyn/.local/share/fnm/node-versions/v24.22.2/installation/bin:$PATH"
  ./node_modules/.bin/oxlint app/components/game/LumenAvatar.vue
  ./node_modules/.bin/tsrs -b --noEmit --runExternalCode
  NUXT_TELEMETRY_DISABLED=1 ./node_modules/.bin/vitest run tests/unit/engine/intro-tour.test.ts
  ```
  Expected: 0 lint warnings/errors, exit 0 typecheck, all tests pass.
- **Feel check**: open `/play` on Level 1 in DevTools Animations panel at `10%` playback speed:
  - Click `Éveiller` → `Suivant` → `Retour` → `Suivant` rapidly: Lumen's facial expressions (`curious → idle → thinking → spark → celebrate`) crossfade cleanly with zero overlapping double-exposed strokes and never stall on rapid clicking.
  - Confirm the teardrop outline and inner glow smoothly shift accent color (`#A78BFA` → `#8CE5C6` → `#38BDF8` → `#FBBF24`) in sync with the eyes.
  - Enable `prefers-reduced-motion: reduce`: eye scale is removed while clean `120ms` opacity crossfade remains.
- **Done when**: all 6 `LumenExpression` states transition via `<Transition name="lumen-face" mode="out-in">` within `<= 140ms`, accent colors glide smoothly, and rapid toggling never leaves an orphaned or double-exposed face group.
