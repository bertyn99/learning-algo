# 013 — Fix Step 2 stage spotlight framing and add mobile top dock for interactive tour steps

- **Status**: DONE
- **Commit**: 5531e5c
- **Severity**: MEDIUM
- **Category**: Physicality & origin + Mobile layout + Missed opportunities
- **Estimated scope**: 2 files (`app/pages/play.vue`, `app/components/game/CompanionTourOverlay.vue`), ~80 lines

## Problem

1. **Step 2 (`goal`) spotlight clips top header and floating card overlaps camera controls (`app/pages/play.vue:706`, `CompanionTourOverlay.vue:96`)**:
   In normal layout, `data-tour="stage-viewport"` is attached to the outer padded `<section>` (`play.vue:706`). Combined with `TourSpotlight`'s `padding: 8`, the spotlight ring reaches up into the top header (`Quitter · LVL 1/40 · Première Lueur`). On desktop `1280×800`, Step 2's bottom-center floating card (`items-end pb-8 sm:pb-10`) sits directly across the bottom-right camera rotate/zoom pill.

```html
<!-- app/pages/play.vue:705-720 — current -->
<section
  data-tour="stage-viewport"
  class="relative flex-1 min-w-0 min-h-[28vh] lg:min-h-0 flex flex-col gap-2 items-center justify-center p-2.5 sm:p-4"
>
  <BlackBoxBar ... />
  <LogicBotStage
```

2. **Mobile Steps 3–4 cover `Programme Principal` (`CompanionTourOverlay.vue:66-71, 170-185`)**:
   On `390×844`, `popoverSide` switches to `"top"`, which positions `<UPopover>` over the middle of the screen (`x=16..316`), biased left and completely covering the `Programme Principal` block list. Players tapping `Avancer` (3×) or `Allumer` (1×) cannot see their newly added rune blocks **Scale in** live.

```ts
// app/components/game/CompanionTourOverlay.vue:66-71 — current
const popoverSide = computed<"top" | "right" | "bottom" | "left">(() => {
  if (viewportWidth.value < 1024) {
    return "top";
  }
  return props.step?.side ?? "bottom";
});
```

3. **Desktop Steps 4–5 popover crowding (`CompanionTourOverlay.vue:173`)**:
   `collisionPadding: 16` allows Step 5 (`execute-btn` at the top of the right sidebar) to drift upward and overlap the top header bar (`52px` tall), and Step 4 (`toolbox-LIGHT`) clamps its popover arrow awkwardly near the `Suivant` button.

## Target

1. **Tight Stage Spotlight Target (`app/pages/play.vue`)**:
   - Move `data-tour="stage-viewport"` from `<section>` (`play.vue:706`) directly onto `<LogicBotStage>` (`play.vue:720`) in normal layout, and onto an inner `absolute inset-4 pointer-events-none` / padded wrapper or `<LogicBotStage>` container in fullscreen (`play.vue:900`) so the spotlight cutout frames only the carved-stone isometric board and clears the top header by `>= 16px`.
2. **Desktop Step 2 Card Clearance (`CompanionTourOverlay.vue`)**:
   - On Step 2 (`isFloatingStageCard`), lift bottom padding to `pb-16 sm:pb-20` (and constrain alignment inside the left stage area on `lg:` via `lg:pr-[356px] xl:pr-[376px]` when not in fullscreen, or keep bottom-center with `pb-16` so it floats cleanly above the bottom-right camera control pill).
3. **Mobile Top-Docked Compact Tour Strip (`< 1024px`) for Interactive Steps (`move`, `light`, `execute`)**:
   - Introduce `usesMobileTopDock = computed(() => viewportWidth.value < 1024 && !usesOverlayCard.value && Boolean(props.step))`.
   - When `usesMobileTopDock` is `true`, disable `<UPopover>` (`:open="tour.open.value && !usesOverlayCard && !usesMobileTopDock"`) and render the tour card in the teleported overlay container pinned neatly near the top safe area (`items-start pt-14 px-3`) with `compact` spacing (`p-3 w-full max-w-[420px]`).
   - Result on `390×844`: the card sits over the upper stage sky, leaving **both** the `Programme Principal` rune list **and** the highlighted toolbox button (`Avancer` / `Allumer` / `Exécuter`) 100% unobstructed and visible while the player builds their first program.
4. **Desktop Popover Header Clearance (`>= 1024px`)**:
   - Update `<UPopover :content="...">` to:
     `:content="{ side: popoverSide, align: 'center', sideOffset: 16, collisionPadding: { top: 68, right: 16, bottom: 16, left: 16 }, sticky: 'always' }"`
   - Top `collisionPadding: 68` guarantees Step 5 (`execute-btn`) stays strictly below the `52px` top header bar, and `align: 'center'` centers the popover arrow against the target medallion on Steps 3–4.

## Repo conventions to follow

- Responsive viewport tracking already uses `useWindowSize()` from `@vueuse/core` in `CompanionTourOverlay.vue:60` and `TourSpotlight.vue:29`.
- Fullscreen HUD uses safe-area spacing classes (`safe-area-top`, `safe-area-bottom`) defined in `app/assets/css/main.css:178-193`.

## Steps

1. In `app/pages/play.vue:706`, remove `data-tour="stage-viewport"` from `<section>` and add `data-tour="stage-viewport"` directly to `<LogicBotStage ... />` at `play.vue:720`.
2. In `app/pages/play.vue:900` (fullscreen layout), keep `<div class="absolute inset-0">` for full-bleed `<LogicBotStage>` and place a non-interactive bounds marker `<div data-tour="stage-viewport" aria-hidden="true" class="pointer-events-none absolute inset-x-4 top-16 bottom-28 rounded-xl" />` so fullscreen Step 2 frames the central board cleanly below the top-left zone plaque and above the bottom command dock.
3. In `app/components/game/CompanionTourOverlay.vue`, add:
   ```ts
   const usesMobileTopDock = computed<boolean>(
     () => viewportWidth.value < 1024 && !usesOverlayCard.value && Boolean(props.step),
   );
   ```
4. Update the teleported overlay wrapper in `app/components/game/CompanionTourOverlay.vue` to render when `tour.open.value && (usesOverlayCard || usesMobileTopDock) && step`:
   - `isCenteredIntro`: `'items-center p-4'`
   - `isFloatingStageCard`: `'items-end p-4 pb-16 sm:pb-20'`
   - `usesMobileTopDock`: `'items-start pt-[calc(3.5rem+env(safe-area-inset-top,0px))] px-3'` (centered horizontally, `w-full max-w-[420px]`, passing `:compact="usesMobileTopDock"` to the card).
5. Update `<UPopover>` in `app/components/game/CompanionTourOverlay.vue`:
   - `:open="tour.open.value && !usesOverlayCard && !usesMobileTopDock"`
   - `:content="{ side: popoverSide, align: 'center', sideOffset: 16, collisionPadding: { top: 68, right: 16, bottom: 16, left: 16 }, sticky: 'always' }"`

## Boundaries

- Do NOT modify `useOpeningTutorial.ts`, `GameViewport.vue`, `GameEditor.vue`, or `GameControls.vue`.
- Do NOT break fullscreen or narrow-viewport `Revoir le tuto` replay behavior.
- Do NOT add new dependencies.

## Verification

- **Mechanical**:
  ```bash
  export PATH="/home/bertyn/.local/share/fnm/node-versions/v24.22.2/installation/bin:$PATH"
  ./node_modules/.bin/oxlint app/pages/play.vue app/components/game/CompanionTourOverlay.vue
  ./node_modules/.bin/tsrs -b --noEmit --runExternalCode
  NUXT_TELEMETRY_DISABLED=1 ./node_modules/.bin/vitest run tests/unit/engine/intro-tour.test.ts
  ```
  Expected: 0 lint warnings/errors, exit 0 typecheck, all tests pass.
- **Feel check**: inspect `/play` (Level 1) in a real browser at both `1280×800` and `390×844` (plus fullscreen):
  - **Desktop `1280×800` Step 2**: spotlight ring hugs the bordered isometric plateau with `>= 8px` clearance below the top header; floating card clears the bottom-right camera rotate/zoom pill.
  - **Desktop `1280×800` Steps 3, 4, 5**: popover arrow points cleanly toward each highlighted button; Step 5 stays completely below the top header (`top >= 68px`).
  - **Mobile `390×844` Steps 3, 4, 5**: Lumen's compact strip sits centered at the top (`top ~56px`), leaving `Programme Principal` and the spotlighted `Avancer` / `Allumer` / `Exécuter` buttons completely unobstructed. Tapping `Avancer` 3× visibly scales in each rune block below the banner.
  - **Live resize `1280×800 ↔ 390×844`** while on Step 3: card switches cleanly between left popover and top dock with zero clipping or off-screen overflow.
- **Done when**: zero overlaps occur across Steps 1–5 on `1280×800`, `390×844`, and fullscreen layouts.
