# 010 — Enlarge tour action hit targets, fix initial focus, and add tactile press feedback

- **Status**: DONE
- **Commit**: 5531e5c
- **Severity**: HIGH
- **Category**: Accessibility + Physicality & origin
- **Estimated scope**: 1 file (`app/components/game/CompanionTourOverlay.vue`), ~70 lines

## Problem

1. **Undersized touch targets on mobile and desktop (`app/components/game/CompanionTourOverlay.vue:128-166, 214-268`)**:
   Every tour control renders below the 40–44px mobile touch minimum (`Passer` measures `36×15px`, `Retour` `52×23px`, `Suivant` `59.6×23px`, `Éveiller` `62.6×23px`, `C'est parti !` `83.5×23px`). On `390×844` touch screens, tapping `Suivant` or `Passer` is error-prone and cramped.

```html
<!-- app/components/game/CompanionTourOverlay.vue:128-166 — current (overlay branch; duplicated at :214-268) -->
<button
  type="button"
  data-testid="tour-skip-btn"
  class="text-[10px] font-mono text-stone-400 hover:text-stone-100 underline underline-offset-2 cursor-pointer transition-colors"
  @click="emit('skip')"
>
  {{ t("tutorial.skip") }}
</button>
...
<div class="flex items-center justify-between gap-2 pt-1">
  <UButton
    data-testid="tour-prev-btn"
    variant="outline"
    color="neutral"
    size="xs"
    :disabled="!tour.hasPrev.value"
    class="border-[#3E4C6E] bg-[#0E111B] text-stone-200 hover:border-mint-300 font-mono text-[10px] cursor-pointer disabled:opacity-35"
    @click="emit('prev')"
  >
    {{ t("tutorial.prev") }}
  </UButton>

  <UButton
    data-testid="tour-next-btn"
    color="primary"
    variant="solid"
    size="xs"
    class="bg-mint-300 hover:bg-mint-200 text-[#0E111B] font-display font-bold uppercase tracking-wider text-[10px] cursor-pointer"
    @click="emit('next')"
  >
    {{ nextLabel }}
  </UButton>
</div>
```

2. **Wrong initial keyboard focus (`app/components/game/CompanionTourOverlay.vue:128, 214`)**:
   Because `tour-skip-btn` (`Passer`) is the first focusable control in DOM order inside `<UPopover>` and the centered modal card, keyboard users or players pressing `Enter` immediately after the tour opens accidentally dismiss the tutorial instead of advancing via `tour-next-btn`.

3. **No tactile press feedback**:
   Neither `tour-prev-btn` nor `tour-next-btn` has `active:scale-[0.97]` press compression with `var(--ease-out)`, making primary tutorial clicks feel flat compared to the rest of the game's rune buttons.

## Target

1. **Mobile-safe touch hitboxes (`>= 40px` height on `< 640px`, crisp `32px` on `>= 640px`)**:
   - `tour-prev-btn` and `tour-next-btn`: `min-h-10 sm:min-h-8 px-3.5 sm:px-3 text-[11px] sm:text-[10px]`.
   - `tour-skip-btn`: keep compact typography (`text-[11px] sm:text-[10px]`) while adding `tap-target-expand` (from `app/assets/css/main.css:198-214`) and `min-h-7 px-1.5 -mr-1.5 rounded` so mobile touch height reaches `>= 40px` without bloating the header visually.
2. **Tactile Press / Tap feedback**:
   - Scoped CSS class `.tour-action-btn` with GPU-safe transition:

```css
/* target */
.tour-action-btn {
  transition:
    transform 140ms var(--ease-out),
    background-color 150ms ease,
    border-color 150ms ease,
    color 150ms ease;
}

.tour-action-btn:not(:disabled):active {
  transform: scale(0.97);
}

@media (prefers-reduced-motion: reduce) {
  .tour-action-btn {
    transition:
      background-color 150ms ease,
      border-color 150ms ease,
      color 150ms ease;
  }

  .tour-action-btn:not(:disabled):active {
    transform: none;
  }
}
```

3. **Primary action focus management**:
   - When `tour.open.value` becomes `true` or `tour.index.value` changes, move focus via `nextTick()` to the active `[data-testid="tour-next-btn"]` element using `focus({ preventScroll: true })`, and prevent `<UPopover>`'s default `openAutoFocus` from focusing `tour-skip-btn` (`@open-auto-focus.prevent` on `<UPopover>` or `content: { ... }` + explicit `nextTick` focus).

## Repo conventions to follow

- Touch target expansion utility `.tap-target-expand` lives in `app/assets/css/main.css:198-214` (expands hit area by `8px` on all sides below `640px`).
- Tactile `:active` scale compression (`scale(0.97)` with `var(--ease-out)`) and reduced-motion override match `app/components/game/GameEditor.vue` (implemented in `plans/006-toolbox-and-block-gpu-transitions-and-press.md`).
- Explicit Vue imports (`import { computed, nextTick, ref, watch } from "vue";`) and strict TypeScript (no `as any` or `@ts-ignore`).

## Steps

1. In `app/components/game/CompanionTourOverlay.vue`, add a `nextBtnRef` template ref (or container ref querying `[data-testid="tour-next-btn"]`) and a `watch(() => [props.tour.open.value, props.tour.index.value] as const, ...)` that focuses the active `tour-next-btn` on `nextTick()` with `{ preventScroll: true }` whenever `props.tour.open.value` is `true`.
2. In `app/components/game/CompanionTourOverlay.vue`, update `tour-skip-btn` classes (in both overlay and popover cards, or in the unified card if Plan `012` is applied first) to:
   `tap-target-expand inline-flex items-center justify-end min-h-7 px-1.5 -mr-1.5 rounded text-[11px] sm:text-[10px] font-mono text-stone-400 hover:text-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-300/70 underline underline-offset-2 cursor-pointer transition-colors`.
3. Update `tour-prev-btn` classes to include `tour-action-btn min-h-10 sm:min-h-8 px-3.5 sm:px-3 border-[#3E4C6E] bg-[#0E111B] text-stone-200 hover:border-mint-300 font-mono text-[11px] sm:text-[10px] cursor-pointer disabled:opacity-35`.
4. Update `tour-next-btn` classes to include `tour-action-btn min-h-10 sm:min-h-8 px-4 sm:px-3.5 bg-mint-300 hover:bg-mint-200 text-[#0E111B] font-display font-bold uppercase tracking-wider text-[11px] sm:text-[10px] cursor-pointer`.
5. Add `<style scoped>` to `app/components/game/CompanionTourOverlay.vue` with the exact `.tour-action-btn` rules and `@media (prefers-reduced-motion: reduce)` override from **Target**.

## Boundaries

- Do NOT modify `useOpeningTutorial.ts`, `TourSpotlight.vue`, or `app/pages/play.vue`.
- Do NOT change `data-testid` attributes (`tour-skip-btn`, `tour-prev-btn`, `tour-next-btn`, `companion-tour-card`).
- Do NOT add new dependencies.
- If Plan `012` has already unified the overlay/popover card markup before this plan runs, apply Steps 2–5 once to the unified card instead of twice.

## Verification

- **Mechanical**:
  ```bash
  export PATH="/home/bertyn/.local/share/fnm/node-versions/v24.22.2/installation/bin:$PATH"
  ./node_modules/.bin/oxlint app/components/game/CompanionTourOverlay.vue
  ./node_modules/.bin/tsrs -b --noEmit --runExternalCode
  NUXT_TELEMETRY_DISABLED=1 ./node_modules/.bin/vitest run tests/unit/engine/intro-tour.test.ts
  ```
  Expected: 0 lint warnings/errors, exit 0 typecheck, all intro-tour tests pass.
- **Feel check**: open `/play` on Level 1 (fresh `localStorage` or click `Revoir le tuto`) at `390×844` and `1280×800`:
  - Inspect bounding boxes of `tour-prev-btn` and `tour-next-btn` at `390×844`: height is `>= 40px`; `tour-skip-btn`'s `::after` pseudo-element expands its mobile hit area past `40px` without overlapping the `1/5` counter.
  - Press `Enter` immediately when Step 1 opens: it triggers `Éveiller` (advances to Step 2) rather than `Passer`.
  - Press and hold `Suivant` / `Éveiller` with DevTools Animations panel at `10%`: button compresses cleanly to `scale(0.97)` over `140ms` and rebounds snappily.
  - Enable `prefers-reduced-motion: reduce` in DevTools Rendering panel: `:active` scale is disabled while hover/background color transitions remain intact.
- **Done when**: all mobile tour buttons have `>= 40px` effective touch height, `document.activeElement` lands on `tour-next-btn` after opening/stepping, and `:active` press feedback is verified at 10% playback.
