# 007 — Add Scale-in block insertion entrance and Loop pip Pop-in feedback

- **Status**: DONE
- **Commit**: 1477deb
- **Severity**: LOW
- **Category**: Missed opportunities + Physicality & origin + Accessibility
- **Estimated scope**: 1 file (`app/components/game/ProgramBlock.vue`)

## Problem

1. **Blocks teleport into the sequence** (`app/components/game/ProgramBlock.vue:221`):
   When a player clicks a toolbox rune to append a block to `PROGRAMME PRINCIPAL`, `PROC 1`, or a focused `LOOP`/`IF` container, the new `.program-block-card` snaps in instantaneously with no entrance continuity.
2. **Loop ember pips snap without feedback** (`app/components/game/ProgramBlock.vue:291-296`):
   Clicking `+` on a `LOOP` block adds a new amber pip dot abruptly instead of giving a tiny physical pop.

```html
<!-- app/components/game/ProgramBlock.vue:291-296 — current -->
<span
  v-for="pip in clampedIterations"
  :key="pip"
  data-testid="loop-pip"
  class="w-1.5 h-1.5 rounded-full bg-amber-400 shadow-[0_0_6px_rgba(245,158,11,0.85)]"
/>
```

## Target

1. **CSS `@starting-style` Scale-in entrance** on `.program-block-card` (never `scale(0)` — start at `scale(0.95)` + `opacity: 0`, settle to `scale(1)` + `opacity: 1` over `160ms var(--ease-out)`):

```css
@starting-style {
  .program-block-card {
    opacity: 0;
    transform: scale(0.95);
  }
}
```

2. **Loop ember pip Pop-in** on `.loop-ember-pip` (`scale(0.9)` + `opacity: 0` → `1` over `140ms var(--ease-out)`):

```css
.loop-ember-pip {
  transition:
    transform 140ms var(--ease-out),
    opacity 140ms var(--ease-out);
}

@starting-style {
  .loop-ember-pip {
    opacity: 0;
    transform: scale(0.9);
  }
}
```

3. **Reduced-motion fallback** inside `@media (prefers-reduced-motion: reduce)`:

```css
@media (prefers-reduced-motion: reduce) {
  @starting-style {
    .program-block-card,
    .loop-ember-pip {
      opacity: 0;
      transform: none;
    }
  }
}
```

## Repo conventions to follow

- Depends on Plan `006` introducing `.program-block-card` and `<style scoped>` in `app/components/game/ProgramBlock.vue`.
- Uses `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` from `app/assets/css/main.css:123`.
- Never uses `scale(0)` (per `AUDIT.md` §3: real-world elements enter from `0.9–0.97`).

## Steps

1. In `app/components/game/ProgramBlock.vue`:
   - Add class `loop-ember-pip` to the `data-testid="loop-pip"` `<span>` (`L291-296`).
   - In `<style scoped>`, add the `@starting-style` rules for `.program-block-card` and `.loop-ember-pip`, plus the reduced-motion `@starting-style` block from Target above.

## Boundaries

- Do NOT modify `GameEditor.vue` or `RuneMedallion.vue`.
- Do NOT wrap `ProgramBlock` in Vue `<TransitionGroup>` (which conflicts with `VueDraggable` / `sortablejs` DOM reordering). Use pure CSS `@starting-style` so drag-and-drop stays 100% interruptible and conflict-free.
- Do NOT add new dependencies.
- If `ProgramBlock.vue` does not yet have `.program-block-card` from Plan `006`, STOP and execute Plan `006` first.

## Verification

- **Mechanical**:
  - `PATH="/home/bertyn/.local/bin:/home/bertyn/.local/share/fnm/node-versions/v24.22.1/installation/bin:$PATH" NUXT_TELEMETRY_DISABLED=1 ./node_modules/.bin/eslint app/components/game/ProgramBlock.vue` → 0 errors.
  - `PATH="/home/bertyn/.local/bin:/home/bertyn/.local/share/fnm/node-versions/v24.22.1/installation/bin:$PATH" NUXT_TELEMETRY_DISABLED=1 ./node_modules/.bin/vue-tsc -p tsconfig.vitest.json --noEmit` → 0 errors.
  - `PATH="/home/bertyn/.local/bin:/home/bertyn/.local/share/fnm/node-versions/v24.22.1/installation/bin:$PATH" NUXT_TELEMETRY_DISABLED=1 ./node_modules/.bin/vitest run tests/components/ProgramBlock.spec.ts` → all tests pass.
- **Feel check**:
  - On `/play`, click toolbox runes rapidly to insert blocks: confirm each block settles in crisply (`scale(0.95) → 1`, `160ms`) without delaying rapid clicking or interfering with drag-to-reorder.
  - Add a `LOOP` block and click `+` several times: confirm each new ember pip pops in cleanly (`140ms`).
  - Set DevTools Animations playback to 10% and verify neither element ever scales from `0`.
  - Toggle `prefers-reduced-motion: reduce` and confirm blocks and pips fade in gently with zero scale movement.
- **Done when**: Mechanical checks pass and slow-motion feel checks confirm crisp `@starting-style` entrances with zero drag-and-drop regressions.
