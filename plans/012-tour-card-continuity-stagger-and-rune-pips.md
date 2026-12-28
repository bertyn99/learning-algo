# 012 — Add tour card continuity transitions, awakening stagger, and pop-in rune progress pips

- **Status**: DONE
- **Commit**: 5531e5c
- **Severity**: HIGH
- **Category**: Easing & duration + Cohesion & tokens + Missed opportunities
- **Estimated scope**: 2 files (`app/components/game/CompanionTourOverlay.vue`, new `app/components/game/CompanionTourCard.vue`), ~240 lines

## Problem

1. **Instantaneous teleport with zero entrance/exit or step transition (`app/components/game/CompanionTourOverlay.vue:92-187`)**:
   Both the centered overlay card (`v-if="tour.open.value && usesOverlayCard && step"`) and `<UPopover>` card have no `<Transition>`, so opening Lumen's tutorial, stepping between Steps 1→5, and closing all snap in 1 frame (`t0 === t80 === t430`).

```html
<!-- app/components/game/CompanionTourOverlay.vue:92-101 — current -->
<Teleport to="body">
  <div
    v-if="tour.open.value && usesOverlayCard && step"
    class="fixed inset-0 z-50 flex justify-center p-4 pointer-events-none"
    :class="isFloatingStageCard ? 'items-end pb-8 sm:pb-10' : 'items-center'"
  >
    <div
      data-testid="companion-tour-card"
      class="pointer-events-auto w-[300px] sm:w-[360px] max-w-[calc(100vw-2rem)] rounded-xl bg-[#121726]/98 backdrop-blur-xl border-2 border-mint-300/60 shadow-[0_20px_50px_-10px_rgba(4,6,12,0.95)] p-4 text-stone-100"
    >
```

2. **Duplicated card markup**:
   Lines `99-167` and `181-269` duplicate the exact same header, `<LumenAvatar>`, copy, and footer buttons across two template branches, making motion choreography and future polish drift easily.

3. **Missed delight on Step 1 (`awakening`) & plain text progress pill (`:228-246`)**:
   - Step 1 is a once-per-player onboarding moment (highest delight budget in `AUDIT.md`), yet avatar, title/lore, and `Éveiller` pop on simultaneously with zero **Stagger** or **Orchestration**.
   - Steps 3–4 render a flat text pill (`0/3 Avancer` with a blinking dot) instead of tactile diamond rune pips (`◆` / `◇`) that **Pop in** as each rune block is added.

```html
<!-- app/components/game/CompanionTourOverlay.vue:228-246 — current -->
<div
  v-if="progressState"
  data-testid="tour-progress-badge"
  class="mb-3 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-mono font-bold tabular-nums"
  :class="
    progressState.done
      ? 'border-mint-300/55 bg-mint-400/15 text-mint-200'
      : 'border-sky-300/45 bg-sky-400/12 text-sky-200'
  "
>
  <span
    class="w-1.5 h-1.5 rounded-full"
    :class="progressState.done ? 'bg-mint-300' : 'bg-sky-300 animate-pulse'"
  />
  {{ progressState.text }}
</div>
```

## Target

1. **Unified `CompanionTourCard.vue`** shared by overlay, popover, and mobile top-dock modes (zero duplicated markup).
2. **Card enter/exit `<Transition>`** (GPU-composited `transform` + `opacity` only, never `scale(0)`):
   - Enter: `opacity: 0; transform: translateY(8px) scale(0.95);` → `opacity: 1; transform: translateY(0) scale(1);` over `200ms var(--ease-out)`.
   - Leave: `opacity: 1; transform: translateY(0) scale(1);` → `opacity: 0; transform: translateY(6px) scale(0.96);` over `150ms var(--ease-out)`.
3. **Keyed step-copy continuity `<Transition mode="out-in">`** on title + body inside the card:
   - Enter: `opacity: 0; transform: translateY(4px);` → `opacity: 1; transform: translateY(0);` over `160ms var(--ease-out)`.
   - Leave: `opacity: 1; transform: translateY(0);` → `opacity: 0; transform: translateY(-4px);` over `110ms var(--ease-out)`.
4. **Awakening Step 1 (`step.id === "awakening"`) decorative stagger** (never blocks clicks — `pointer-events` always enabled):
   - Avatar medallion: `animation: tour-pop-in 220ms var(--ease-out) both;` (`0ms` delay, `scale(0.92)` → `1`).
   - Title + lore copy: `animation: tour-pop-in 220ms var(--ease-out) 50ms both;` (`translateY(6px) scale(0.98)` → `none`).
   - Action row (`Éveiller`): `animation: tour-pop-in 200ms var(--ease-out) 100ms both;` (`translateY(4px)` → `none`).
5. **Diamond rune progress pips (`◆` lit / `◇` unlit)** inside `data-testid="tour-progress-badge"`:
   - Render `targetCount` individual rune diamonds alongside the accessible count text (`{current}/{target} Avancer` / `{current}/{target} Allumer`).
   - Newly lit pip gets `.tour-rune-pip--lit` running a crisp **Pop in** keyframe:

```css
/* target */
@keyframes tour-rune-pip-pop {
  0% {
    opacity: 0.4;
    transform: scale(0.85);
  }
  60% {
    opacity: 1;
    transform: scale(1.18);
  }
  100% {
    opacity: 1;
    transform: scale(1);
  }
}

.tour-rune-pip--lit {
  animation: tour-rune-pip-pop 200ms var(--ease-out) both;
}
```

6. **Reduced-motion fallback**:
   - Under `@media (prefers-reduced-motion: reduce)`, drop all `translateY` and `scale` transforms on card transitions, awakening stagger, and rune pips; keep clean `opacity` fades (`150ms ease`).

## Repo conventions to follow

- Shared motion tokens live in `app/assets/css/main.css:123-127` (`--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`).
- Diamond beacon pips (`◆` / `◇`) are already used in `app/pages/play.vue:997-1007` (`beaconPips`) and `plans/007-block-insertion-scale-in-and-loop-pip-pop.md` established `@keyframes` pop-in for lit pips.
- Explicit imports, `import type`, `defineProps` / `defineEmits` with TypeScript signatures per `AGENTS.md`.

## Steps

1. Create `app/components/game/CompanionTourCard.vue` accepting props:
   - `step: OpeningTourStep`
   - `stepIndex: number`
   - `stepTotal: number`
   - `hasPrev: boolean`
   - `hasNext: boolean`
   - `mood: LumenMood`
   - `accentHex: string`
   - `nextLabel: string`
   - `progressState: { current: number; target: number; text: string; done: boolean } | null`
   - `compact?: boolean` (for mobile top dock in Plan `013`)
   and emitting `next`, `prev`, `skip`.
2. Inside `CompanionTourCard.vue`:
   - Preserve all existing `data-testid` hooks (`companion-tour-card`, `tour-skip-btn`, `tour-step-body`, `tour-progress-badge`, `tour-prev-btn`, `tour-next-btn`).
   - Wrap the step title + body copy block in `<Transition name="tour-step-copy" mode="out-in">` keyed by `step.id`.
   - Apply awakening stagger classes (`tour-awaken-avatar`, `tour-awaken-copy`, `tour-awaken-actions`) only when `step.id === "awakening"`.
   - Inside `data-testid="tour-progress-badge"`, render `v-for="n in progressState.target"` diamond rune spans (`◆` when `n <= progressState.current` with class `tour-rune-pip--lit text-mint-300`, `◇` when unlit with `text-sky-300/60`) followed by `<span>{{ progressState.text }}</span>`.
3. In `app/components/game/CompanionTourOverlay.vue`:
   - Extend `progressState` computed to return `{ current, target: step.targetCount, text, done }`.
   - Replace both duplicated card markup blocks with `<CompanionTourCard ... />`.
   - Wrap the teleported overlay container in `<Transition name="tour-card-fade" appear>` and add CSS enter/leave animation to the `<UPopover>` content wrapper (`data-[state=open]:animate-...` or `<Transition name="tour-card-fade" appear>` inside `#content`).
4. Add scoped CSS transitions, keyframes (`tour-pop-in`, `tour-rune-pip-pop`), and `@media (prefers-reduced-motion: reduce)` opacity-only fallbacks in `CompanionTourCard.vue` and `CompanionTourOverlay.vue`.

## Boundaries

- Do NOT modify `useOpeningTutorial.ts`, `TourSpotlight.vue`, `app/pages/play.vue`, or `i18n/locales/*.json`.
- Do NOT change any `data-testid` attribute names or text keys.
- Do NOT add new dependencies.
- Keep `tour-card-fade` durations strictly `<= 200ms` enter and `<= 150ms` leave.

## Verification

- **Mechanical**:
  ```bash
  export PATH="/home/bertyn/.local/share/fnm/node-versions/v24.22.2/installation/bin:$PATH"
  ./node_modules/.bin/oxlint app/components/game/CompanionTourCard.vue app/components/game/CompanionTourOverlay.vue
  ./node_modules/.bin/tsrs -b --noEmit --runExternalCode
  NUXT_TELEMETRY_DISABLED=1 ./node_modules/.bin/vitest run tests/unit/engine/intro-tour.test.ts
  ```
  Expected: 0 lint warnings/errors, exit 0 typecheck, all tests pass.
- **Feel check**: open `/play` on Level 1 in DevTools Animations panel at `10%` playback speed:
  - On Step 1 (`awakening`), confirm card scales from `0.95` + `8px` offset (never from `0`) and avatar → title/lore (`50ms`) → `Éveiller` (`100ms`) stagger cleanly while `Éveiller` remains immediately clickable mid-stagger.
  - Click `Éveiller` → `Suivant` → `Retour` rapidly: step copy cross-transitions cleanly without freezing or sticking.
  - On Step 3 (`move`), click `Avancer` 3 times: each diamond pip pops from `◇` → `◆` (`scale 0.85 → 1.18 → 1`) before auto-advancing to Step 4.
  - Toggle `prefers-reduced-motion: reduce`: movement and scale are removed while opacity fades remain visible.
- **Done when**: card markup exists in a single component (`CompanionTourCard.vue`), all transitions use `var(--ease-out)` within budget, awakening stagger and diamond rune pip pop-ins are verified at 10% speed, and reduced-motion keeps opacity feedback.
