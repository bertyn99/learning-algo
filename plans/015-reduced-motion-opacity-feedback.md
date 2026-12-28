# 015 — Preserve opacity feedback under prefers-reduced-motion across Lumen and play controls

- **Status**: DONE
- **Commit**: 5531e5c
- **Severity**: MEDIUM
- **Category**: Accessibility
- **Estimated scope**: 4 files (`app/components/game/LumenAvatar.vue`, `app/components/game/SanctumCompanion.vue`, `app/components/game/CompanionTourOverlay.vue`, `app/pages/play.vue`), ~45 lines

## Problem

1. **Blanket `animation: none !important;` removes all state feedback under reduced motion (`app/components/game/LumenAvatar.vue:179-184`, `app/components/game/SanctumCompanion.vue:624-629`)**:
   Per `AUDIT.md`, `prefers-reduced-motion: reduce` means dropping positional/rotational movement — **not** zero feedback. Currently, Lumen's `thinking` halo spin and idle/celebrate wisp bob are killed with `!important`, leaving no gentle opacity or state transition when Lumen shifts between `idle`, `thinking`, and `celebrate`.

```css
/* app/components/game/LumenAvatar.vue:179-184 — current */
@media (prefers-reduced-motion: reduce) {
  .wisp-eyes-blink,
  .wisp-halo-spin {
    animation: none !important;
  }
}
```

```css
/* app/components/game/SanctumCompanion.vue:624-629 — current */
@media (prefers-reduced-motion: reduce) {
  .wisp-idle,
  .wisp-thinking,
  .wisp-celebrate {
    animation: none !important;
  }
}
```

2. **Ungated `animate-pulse` dots and buttons ignore `prefers-reduced-motion`**:
   - `app/components/game/CompanionTourOverlay.vue:241`: `class="w-1.5 h-1.5 rounded-full"` with `animate-pulse` (if Plan `012` replaces this with diamond pips, ensure no ungated `animate-pulse` remains).
   - `app/components/game/SanctumCompanion.vue:595`: unread notification pip (`bg-amber-300 ring-2 ring-[#0E111B] animate-pulse`) keeps pulsing even when `prefers-reduced-motion: reduce` is enabled.
   - `app/pages/play.vue:812, 1112`: collapsed execute buttons (`bg-mint-300/20 border-mint-300 text-mint-200 animate-pulse`) pulse continuously during execution without `motion-reduce:animate-none`.

3. **Ungated hover scale on Lumen avatar (`app/components/game/SanctumCompanion.vue:586`)**:
   `hover:scale-105 active:scale-95` applies hover scaling on touch devices (sticky hover on mobile tap) and retains transform motion under `prefers-reduced-motion: reduce`.

## Target

1. **`LumenAvatar.vue`**:
   - Remove `!important` from reduced-motion rules.
   - Stop `wisp-blink` (`scaleY`) and `wisp-spin` (`rotate`) transforms under `prefers-reduced-motion: reduce`, and keep a gentle opacity-only breathing cue on `.wisp-halo-spin` (`@keyframes wisp-halo-fade`, `opacity: 0.45 ↔ 0.85`, `2.4s ease-in-out infinite`) plus smooth `stroke` / `fill` / `opacity` transitions (`180ms ease`) so `thinking` state stays visibly alive without spinning.

```css
/* app/components/game/LumenAvatar.vue — target */
@keyframes wisp-halo-fade {
  0%,
  100% {
    opacity: 0.45;
  }
  50% {
    opacity: 0.85;
  }
}

.wisp-halo {
  transition:
    stroke 180ms ease,
    opacity 180ms ease;
}

@media (prefers-reduced-motion: reduce) {
  .wisp-eyes-blink {
    animation: none;
  }

  .wisp-halo-spin {
    animation: wisp-halo-fade 2.4s ease-in-out infinite;
  }
}
```

2. **`SanctumCompanion.vue`**:
   - Gate avatar hover scale behind `@media (hover: hover) and (pointer: fine)` in `<style scoped>` (`.companion-avatar-btn`), keep `:active` `scale(0.95)` with `var(--ease-out)` for normal motion, and drop transform under `prefers-reduced-motion: reduce` while preserving border/box-shadow/opacity transitions (`180ms ease`).
   - Replace `animation: none !important;` on `.wisp-idle`, `.wisp-thinking`, `.wisp-celebrate` with `animation: none;` (stopping vertical bobbing) while keeping subtle static glow / opacity transition (`transition: opacity 180ms ease, border-color 180ms ease, box-shadow 180ms ease`).
   - Add `motion-reduce:animate-none` to the unread attention pip at `SanctumCompanion.vue:595`.
3. **`CompanionTourOverlay.vue` & `app/pages/play.vue`**:
   - Add `motion-reduce:animate-none` to any `animate-pulse` status indicator (`CompanionTourOverlay.vue:241` if still present, `play.vue:812`, `play.vue:1112`).

## Repo conventions to follow

- `plans/004-robot-reduced-motion-and-mood-pop-in.md` and `plans/006-toolbox-and-block-gpu-transitions-and-press.md` demonstrate opacity-preserving `@media (prefers-reduced-motion: reduce)` and `@media (hover: hover) and (pointer: fine)` gating.
- Never use `!important` in scoped component reduced-motion blocks.

## Steps

1. In `app/components/game/LumenAvatar.vue`:
   - Add class `wisp-halo` to the `<circle cx="24" cy="24" r="16" ... />` rotating halo (`:27-35`).
   - Add `@keyframes wisp-halo-fade`, `.wisp-halo`, and update `@media (prefers-reduced-motion: reduce)` per **Target** (removing `!important`).
2. In `app/components/game/SanctumCompanion.vue`:
   - On `<button data-testid="companion-avatar">` (`:586`), replace `hover:scale-105 active:scale-95` with scoped class `companion-avatar-btn`.
   - On the unread notification pip (`:595`), add `motion-reduce:animate-none`.
   - In `<style scoped>` (`:603-630`), add `.companion-avatar-btn` rules with `@media (hover: hover) and (pointer: fine)` for `scale(1.05)`, `:active { transform: scale(0.95); }`, and clean `@media (prefers-reduced-motion: reduce)` removing `!important` and disabling bobbing/scale transforms while keeping opacity/border/glow transitions.
3. In `app/pages/play.vue:812` and `play.vue:1112`, change `animate-pulse` to `animate-pulse motion-reduce:animate-none`.
4. If `CompanionTourOverlay.vue:241` still contains `animate-pulse` (i.e. Plan `012` has not yet replaced it with diamond pips), add `motion-reduce:animate-none` there as well.

## Boundaries

- Do NOT modify `useOpeningTutorial.ts`, `TourSpotlight.vue`, or `GameViewport.vue`.
- Do NOT disable opacity or color transitions under `prefers-reduced-motion: reduce`.
- Do NOT add new dependencies.

## Verification

- **Mechanical**:
  ```bash
  export PATH="/home/bertyn/.local/share/fnm/node-versions/v24.22.2/installation/bin:$PATH"
  grep -n "animation: none !important" app/components/game/LumenAvatar.vue app/components/game/SanctumCompanion.vue && exit 1 || echo "clean"
  ./node_modules/.bin/oxlint app/components/game/LumenAvatar.vue app/components/game/SanctumCompanion.vue app/pages/play.vue
  ./node_modules/.bin/tsrs -b --noEmit --runExternalCode
  ```
  Expected: `clean`, 0 lint warnings/errors, exit 0 typecheck.
- **Feel check**: open `/play` in Chrome DevTools Rendering panel with `prefers-reduced-motion: reduce` enabled:
  - Inspect Lumen during Step 3 (`thinking`) or while executing a program: halo does not rotate and avatar does not bob vertically, but the halo softly fades (`0.45 ↔ 0.85`) and ring/border colors still transition cleanly.
  - Unread amber dot on `SanctumCompanion` and collapsed `RUNNING` execute button stay steady (no pulse).
  - Switch DevTools to mobile touch emulation (`390×844`, `hover: none`): tapping Lumen's avatar does not stick in a `scale(1.05)` hovered state.
- **Done when**: zero `animation: none !important` blocks remain in `LumenAvatar.vue`/`SanctumCompanion.vue`, all `animate-pulse` badges respect `motion-reduce:animate-none`, and hover scale on `companion-avatar` is gated to fine pointers.
