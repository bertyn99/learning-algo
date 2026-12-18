# 006 — Replace transition-all with GPU-safe transitions, tactile press, and gated hover catchlight

- **Status**: DONE
- **Commit**: 1477deb
- **Severity**: HIGH
- **Category**: Performance + Physicality & origin + Accessibility + Cohesion & tokens
- **Estimated scope**: 2 files (`app/components/game/ProgramBlock.vue`, `app/components/game/GameEditor.vue`)

## Problem

1. **`transition-all` on high-frequency interactive blocks and toolbox tiles** (`ProgramBlock.vue:222,250,327,387,398` and `GameEditor.vue:424,435,446,481,536,640`):
   Animating `all` forces off-GPU transitions on unintended properties (`box-shadow`, layout, borders) and uses Tailwind's weak default easing (`cubic-bezier(0.4, 0, 0.2, 1)`) instead of the repo's `--ease-out` token.

```html
<!-- app/components/game/ProgramBlock.vue:221-222 — current -->
<div
  class="stone-chip flex flex-col p-2 rounded-md transition-all duration-200 cursor-move group relative min-h-[40px] min-w-0"
```

```html
<!-- app/components/game/GameEditor.vue:636-659 — current -->
<button
  v-for="command in availableBlocks"
  :key="command"
  type="button"
  class="stone-chip flex flex-col items-center justify-center gap-1 px-2.5 py-2 min-h-[44px] min-w-[72px] rounded-md transition-all font-mono font-bold uppercase text-[9px] tracking-wider relative"
  :class="[
    getToolboxSurfaceClass(command),
    !canAddMore
      ? 'opacity-40 cursor-not-allowed grayscale'
      : 'hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 group cursor-pointer',
  ]"
  @click="addBlock(command)"
>
  <div class="flex items-center gap-1">
    <RuneMedallion :family="getToolboxFamily(command)" size="sm" />
    <UIcon
      :name="getToolboxIcon(command)"
      class="w-3.5 h-3.5 text-stone-100 transition-transform group-hover:scale-110"
    />
  </div>
```

2. **Missing physical press feedback**:
   Toolbox rune chips, Undo/Redo/Clear buttons, loop `-`/`+` steppers, and condition rune selector buttons lack `scale(0.97)` on `:active`. `active:translate-y-0` only undoes hover and gives zero tactile feedback on touch or non-hovered clicks.
3. **Ungated hover transforms & missing `prefers-reduced-motion`**:
   `hover:-translate-y-0.5` and `group-hover:scale-110` trigger sticky hovers on touch devices because they are not wrapped in `@media (hover: hover) and (pointer: fine)`. Neither `GameEditor.vue` nor `ProgramBlock.vue` handles `prefers-reduced-motion: reduce`.

## Target

1. **Explicit GPU-safe transitions using `--ease-out`** (`cubic-bezier(0.23, 1, 0.32, 1)` from `app/assets/css/main.css:123`):
   - Replace every `transition-all` in `ProgramBlock.vue` and `GameEditor.vue` with targeted classes (`transition-colors duration-150`, `transition-opacity duration-150`, or scoped CSS classes using `transform` and `opacity`).
2. **Tactile Press / Tap feedback & Gated Medallion Hover Catchlight** in `GameEditor.vue` `<style scoped>`:

```css
.toolbox-rune-btn,
.editor-tool-btn {
  transition:
    transform 160ms var(--ease-out),
    opacity 150ms ease,
    border-color 150ms ease,
    color 150ms ease;
}

.toolbox-rune-btn:not(:disabled):active,
.editor-tool-btn:not(:disabled):active {
  transform: scale(0.97);
}

.toolbox-rune-btn .toolbox-medallion {
  transition: transform 150ms var(--ease-out);
}

@media (hover: hover) and (pointer: fine) {
  .toolbox-rune-btn:not(:disabled):hover {
    transform: translateY(-2px);
  }

  .toolbox-rune-btn:not(:disabled):hover .toolbox-medallion {
    transform: scale(1.06);
  }

  .toolbox-rune-btn:not(:disabled):hover .rune-medallion__glow {
    opacity: 0.6;
  }

  .toolbox-rune-btn:not(:disabled):active {
    transform: scale(0.97);
  }
}

@media (prefers-reduced-motion: reduce) {
  .toolbox-rune-btn,
  .editor-tool-btn,
  .toolbox-rune-btn .toolbox-medallion {
    transition:
      opacity 150ms ease,
      color 150ms ease,
      border-color 150ms ease;
  }

  .toolbox-rune-btn:not(:disabled):hover,
  .toolbox-rune-btn:not(:disabled):active,
  .editor-tool-btn:not(:disabled):active,
  .toolbox-rune-btn:not(:disabled):hover .toolbox-medallion {
    transform: none;
  }
}
```

3. **Block & Stepper transitions** in `ProgramBlock.vue` `<style scoped>`:

```css
.program-block-card {
  transition:
    transform 160ms var(--ease-out),
    opacity 160ms var(--ease-out),
    border-color 150ms ease,
    box-shadow 150ms ease;
}

.program-block-delete {
  transition:
    opacity 150ms var(--ease-out),
    background-color 150ms ease,
    transform 150ms var(--ease-out);
}

.program-block-delete:active,
.block-control-btn:not(:disabled):active {
  transform: scale(0.95);
}

.block-control-btn {
  transition:
    transform 150ms var(--ease-out),
    border-color 150ms ease,
    color 150ms ease,
    background-color 150ms ease;
}

@media (prefers-reduced-motion: reduce) {
  .program-block-card,
  .program-block-delete,
  .block-control-btn {
    transition:
      opacity 150ms ease,
      border-color 150ms ease,
      background-color 150ms ease;
  }

  .program-block-card,
  .program-block-delete:active,
  .block-control-btn:not(:disabled):active {
    transform: none;
  }
}
```

## Repo conventions to follow

- Motion tokens live in `app/assets/css/main.css:122-125`: `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`.
- Keep Tailwind utility classes for layout/colors; use `<style scoped>` for custom motion curves, `:active` press scale, and media-query-gated hover/reduced-motion rules.
- ESLint (`@antfu/eslint-config`) enforces multi-line attributes when an element has >1 attribute.

## Steps

1. Update `app/components/game/GameEditor.vue`:
   - On Undo (`L424`), Redo (`L435`), and Clear (`L446`) buttons: replace `transition-all` with `editor-tool-btn`.
   - On `main-panel` (`L481`) and `proc1-panel` (`L536`): replace `transition-all duration-200` with `transition-colors duration-150`.
   - On toolbox `<button>` (`L636-659`):
     - Add `:disabled="!canAddMore"`.
     - Replace `transition-all` with `toolbox-rune-btn`.
     - Remove `hover:-translate-y-0.5` and `active:translate-y-0` from the dynamic `:class` (leave `hover:brightness-110 group cursor-pointer`).
     - Add `class="toolbox-medallion"` to `<RuneMedallion>` (`L650`).
     - Remove `transition-transform group-hover:scale-110` from the adjacent `<UIcon>` (`L653`) so the medallion itself is the focal hover target.
   - Add `<style scoped>` with the exact CSS from Target #2.
2. Update `app/components/game/ProgramBlock.vue`:
   - On root `.stone-chip` (`L222`): replace `transition-all duration-200` with `program-block-card`.
   - On delete `<button>` (`L250`): replace `transition-all` with `program-block-delete`.
   - On nested container wrappers (`L327`, `L398`): replace `transition-all` with `transition-colors duration-150`.
   - On loop `-`/`+` buttons (`L306`, `L316`) and condition rune buttons (`L387`): replace `transition-colors` / `transition-all` with `block-control-btn`.
   - Add `<style scoped>` with the exact CSS from Target #3.

## Boundaries

- Do NOT modify `RuneMedallion.vue` SVG markup (handled by Plan `005`).
- Do NOT add `@starting-style` block entrance or pip pop-in animations here (handled by Plan `007`).
- Do NOT alter drag-and-drop `VueDraggable` props (`:animation="200"`, `group="program"`, `handle=".drag-handle"`).
- Do NOT add new dependencies.
- If lines have drifted from commit `1477deb`, STOP and report.

## Verification

- **Mechanical**:
  - `grep -n "transition-all" app/components/game/ProgramBlock.vue app/components/game/GameEditor.vue` → 0 matches.
  - `PATH="/home/bertyn/.local/bin:/home/bertyn/.local/share/fnm/node-versions/v24.22.1/installation/bin:$PATH" NUXT_TELEMETRY_DISABLED=1 ./node_modules/.bin/eslint app/components/game/ProgramBlock.vue app/components/game/GameEditor.vue` → 0 errors.
  - `PATH="/home/bertyn/.local/bin:/home/bertyn/.local/share/fnm/node-versions/v24.22.1/installation/bin:$PATH" NUXT_TELEMETRY_DISABLED=1 ./node_modules/.bin/vue-tsc -p tsconfig.vitest.json --noEmit` → 0 errors.
  - `PATH="/home/bertyn/.local/bin:/home/bertyn/.local/share/fnm/node-versions/v24.22.1/installation/bin:$PATH" NUXT_TELEMETRY_DISABLED=1 ./node_modules/.bin/vitest run tests/components/ProgramBlock.spec.ts tests/components/GameEditor.test.ts` → all tests pass.
- **Feel check**:
  - Click and hold toolbox rune buttons and Undo/Redo/Clear on `/play`: confirm crisp `scale(0.97)` press response (`160ms var(--ease-out)`), never sluggish.
  - Hover toolbox buttons with a mouse: confirm the medallion lifts (`scale(1.06)`) and its inner glow brightens; emulate a touch device in DevTools and tap a toolbox tile → confirm no sticky hover lift.
  - Toggle `prefers-reduced-motion: reduce`: confirm hover/press scale transforms are suppressed while color/opacity feedback remains intact.
- **Done when**: Zero `transition-all` occurrences remain in both files, all tests/lint/typecheck pass, and feel checks confirm tactile press and gated hover.
