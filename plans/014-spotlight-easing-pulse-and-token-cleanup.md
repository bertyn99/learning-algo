# 014 — Upgrade TourSpotlight easing & pulse, anchor SanctumCompanion origin, and dedupe --ease-spring

- **Status**: DONE
- **Commit**: 5531e5c
- **Severity**: MEDIUM
- **Category**: Cohesion & tokens + Performance + Missed opportunities
- **Estimated scope**: 3 files (`app/components/game/TourSpotlight.vue`, `app/components/game/SanctumCompanion.vue`, `app/assets/css/main.css`), ~75 lines

## Problem

1. **Spotlight ring uses bare `ease-out` and lacks a subtle pulse beacon (`app/components/game/TourSpotlight.vue:65-85`)**:
   Moving the spotlight ring from target to target (`stage-viewport` → `toolbox-MOVE` → `toolbox-LIGHT` → `execute-btn`) is on-screen movement, which `AUDIT.md` specifies should use strong `var(--ease-in-out)` (`cubic-bezier(0.77, 0, 0.175, 1)`), not weak built-in `ease-out`. In addition, the backdrop snaps in without a `<Transition>`, and on mobile Step 5 (`execute-btn`), the static ring glow looks subtle against the bright mint button without an ambient **Pulse** halo.

```html
<!-- app/components/game/TourSpotlight.vue:65-85 — current -->
<div
  aria-hidden="true"
  data-testid="tour-spotlight-backdrop"
  class="fixed inset-0 z-40 bg-[#07090F]/70 backdrop-blur-[1px] transition-opacity duration-200"
  :class="props.hasTarget && !hole ? 'pointer-events-none' : ''"
  :style="{ clipPath }"
/>
<div
  v-if="hole"
  aria-hidden="true"
  data-testid="tour-spotlight-ring"
  class="fixed top-0 left-0 z-40 pointer-events-none ring-2 ring-mint-300 shadow-[0_0_24px_rgba(140,229,198,0.45)] transition-[transform,width,height] duration-200 ease-out motion-reduce:transition-none"
  :style="{
    width: `${hole.w}px`,
    height: `${hole.h}px`,
    borderRadius: `${hole.r}px`,
    transform: `translate(${hole.x}px, ${hole.y}px)`,
  }"
/>
```

2. **`SanctumCompanion` speech bubble scales from center instead of Lumen's avatar trigger (`app/components/game/SanctumCompanion.vue:315-334`)**:
   `<Transition>` applies `scale-95` / `scale-100` without `origin-bottom-left` (or `max-sm:origin-top-left` when mobile `above-dock` uses `flex-col-reverse`), breaking physical connection to the wisp avatar button, and uses bare `ease-out` instead of `ease-[var(--ease-out)]`.

```html
<!-- app/components/game/SanctumCompanion.vue:315-334 — current -->
<Transition
  enter-active-class="transition duration-200 ease-out"
  enter-from-class="translate-y-2 scale-95 opacity-0"
  enter-to-class="translate-y-0 scale-100 opacity-100"
  leave-active-class="transition duration-150 ease-out"
  leave-from-class="translate-y-0 scale-100 opacity-100"
  leave-to-class="translate-y-2 scale-95 opacity-0"
>
  <div
    v-if="isBubbleOpen && level"
    data-testid="companion-bubble"
    role="status"
    class="pointer-events-auto relative w-[285px] sm:w-[330px] rounded-xl bg-[#121726]/96 backdrop-blur-xl border-2 p-3.5 text-stone-100"
    :class="bubbleBorderClass"
  >
```

3. **Duplicate magic easing value in `app/assets/css/main.css:125-127`**:
   `--ease-spring` duplicates `--ease-drawer`'s exact `cubic-bezier(0.32, 0.72, 0, 1)` string verbatim instead of aliasing it.

```css
/* app/assets/css/main.css:122-127 — current */
--ease-out: cubic-bezier(0.23, 1, 0.32, 1);
--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
--ease-premium: cubic-bezier(0.22, 1, 0.36, 1);
--ease-spring: cubic-bezier(0.32, 0.72, 0, 1);
```

## Target

1. **`TourSpotlight.vue`**:
   - Wrap the teleported spotlight content in `<Transition name="tour-spotlight-fade" appear>` (`opacity 180ms var(--ease-out)` enter / `140ms var(--ease-out)` leave).
   - Transition the ring with `240ms var(--ease-in-out)` (`cubic-bezier(0.77, 0, 0.175, 1)`).
   - Add a GPU-only `::after` **Pulse** halo on `.tour-spotlight-ring` (animating `transform` + `opacity` only — never `box-shadow`!) so every spotlighted target (`Avancer`, `Allumer`, `Exécuter`) breathes subtly and reads crisply on mobile:

```css
/* app/components/game/TourSpotlight.vue — target */
.tour-spotlight-ring {
  transition:
    transform 240ms var(--ease-in-out),
    width 240ms var(--ease-in-out),
    height 240ms var(--ease-in-out),
    border-radius 240ms var(--ease-in-out);
}

.tour-spotlight-ring::after {
  content: "";
  position: absolute;
  inset: -4px;
  border-radius: inherit;
  border: 2px solid rgba(140, 229, 198, 0.65);
  pointer-events: none;
  animation: tour-ring-pulse 2.2s ease-in-out infinite;
}

@keyframes tour-ring-pulse {
  0%,
  100% {
    opacity: 0.28;
    transform: scale(1);
  }
  50% {
    opacity: 0.75;
    transform: scale(1.03);
  }
}

@media (prefers-reduced-motion: reduce) {
  .tour-spotlight-ring {
    transition: none;
  }

  .tour-spotlight-ring::after {
    animation: none;
    opacity: 0.55;
    transform: none;
  }
}
```

2. **`SanctumCompanion.vue:315-334`**:
   - Use `ease-[var(--ease-out)]` and GPU-only `transition-[transform,opacity]` on the speech bubble `<Transition>`.
   - Anchor `transform-origin` to Lumen's avatar: `origin-bottom-left` by default, and `max-sm:origin-top-left` when `props.placement === 'above-dock' || props.placement === 'above-dock-expanded'`.
   - Under `prefers-reduced-motion: reduce`, keep opacity transition while skipping `translate-y-2` and `scale-95` (`motion-reduce:translate-y-0 motion-reduce:scale-100`).

3. **`app/assets/css/main.css:127`**:
   - Deduplicate `--ease-spring` by aliasing it to `--ease-drawer`:
     `--ease-spring: var(--ease-drawer);` (preserving exact behavior for existing CTA buttons in `app/app.vue` and `app/pages/index.vue` without repeating the magic cubic-bezier).

## Repo conventions to follow

- `app/assets/css/main.css:123-127` is the canonical location for shared easing tokens (`--ease-out`, `--ease-in-out`, `--ease-drawer`).
- `plans/001-motion-tokens-and-stage-easing.md` introduced `--ease-in-out` specifically for on-screen spatial travel.

## Steps

1. In `app/assets/css/main.css:127`, change `--ease-spring: cubic-bezier(0.32, 0.72, 0, 1);` to `--ease-spring: var(--ease-drawer);`.
2. In `app/components/game/TourSpotlight.vue`:
   - Wrap the `v-if="tour.open.value"` fragment in `<Transition name="tour-spotlight-fade" appear>` with a single wrapper `<div v-if="tour.open.value" class="contents">` (or two `<Transition name="tour-spotlight-fade" appear>` elements for backdrop and ring, since `display: contents` does not animate `opacity` — use a `<div v-if="tour.open.value" class="fixed inset-0 z-40 pointer-events-none">` wrapper where the backdrop keeps `pointer-events-auto` unless `props.hasTarget && !hole`).
   - Add class `tour-spotlight-ring` to `[data-testid="tour-spotlight-ring"]` and remove inline `transition-[transform,width,height] duration-200 ease-out`.
   - Add `<style scoped>` with `.tour-spotlight-fade-*`, `.tour-spotlight-ring`, `.tour-spotlight-ring::after`, `@keyframes tour-ring-pulse`, and `@media (prefers-reduced-motion: reduce)`.
3. In `app/components/game/SanctumCompanion.vue:315-334`:
   - Update `<Transition>` classes to:
     - `enter-active-class="transition-[transform,opacity] duration-200 ease-[var(--ease-out)]"`
     - `enter-from-class="translate-y-2 scale-95 opacity-0 motion-reduce:translate-y-0 motion-reduce:scale-100"`
     - `enter-to-class="translate-y-0 scale-100 opacity-100"`
     - `leave-active-class="transition-[transform,opacity] duration-150 ease-[var(--ease-out)]"`
     - `leave-from-class="translate-y-0 scale-100 opacity-100"`
     - `leave-to-class="translate-y-2 scale-95 opacity-0 motion-reduce:translate-y-0 motion-reduce:scale-100"`
   - Add `origin-bottom-left` and conditional `props.placement === 'above-dock' || props.placement === 'above-dock-expanded' ? 'max-sm:origin-top-left' : ''` to `[data-testid="companion-bubble"]`.

## Boundaries

- Do NOT modify `CompanionTourOverlay.vue`, `useOpeningTutorial.ts`, `app/app.vue`, or `app/pages/index.vue`.
- Do NOT break click-through inside the spotlight hole (`backdrop` must stay `clip-path` cut out so target buttons remain clickable).
- Do NOT animate `box-shadow` in `@keyframes tour-ring-pulse` (use `opacity` + `transform` on `::after` only).
- Do NOT add new dependencies.

## Verification

- **Mechanical**:
  ```bash
  export PATH="/home/bertyn/.local/share/fnm/node-versions/v24.22.2/installation/bin:$PATH"
  ./node_modules/.bin/oxlint app/components/game/TourSpotlight.vue app/components/game/SanctumCompanion.vue
  ./node_modules/.bin/tsrs -b --noEmit --runExternalCode
  NUXT_TELEMETRY_DISABLED=1 ./node_modules/.bin/vitest run tests/unit/engine/intro-tour.test.ts
  ```
  Expected: 0 lint warnings/errors, exit 0 typecheck, all tests pass.
- **Feel check**: inspect `/play` at `10%` playback speed in Chrome DevTools Animations panel:
  - Step through Steps 2 → 3 → 4 → 5: the spotlight ring accelerates and settles smoothly with `--ease-in-out` over `240ms`, and the subtle pulsing halo makes Step 5 (`Exécuter`) unmistakable on both `1280×800` and `390×844`.
  - Click inside the spotlight hole on `Avancer`, `Allumer`, and `Exécuter`: clicks pass through cleanly.
  - After closing the tour, click Lumen's bottom-left avatar button to toggle `SanctumCompanion`: speech bubble scales out from Lumen's bottom-left avatar (`origin-bottom-left`), never from center.
  - Enable `prefers-reduced-motion: reduce`: spotlight ring stops pulsing (static `opacity: 0.55` halo remains) and `SanctumCompanion` fades cleanly with zero vertical/scale motion.
- **Done when**: spotlight ring uses `var(--ease-in-out)` + GPU pulse halo, `SanctumCompanion` scales from `origin-bottom-left`, and `--ease-spring` aliases `--ease-drawer`.
