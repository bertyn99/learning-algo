# 005 — Redesign RuneMedallion to match Grimoire art & add active ignition pulse

- **Status**: DONE
- **Commit**: 1477deb
- **Severity**: HIGH
- **Category**: Visual craft + Missed opportunities (Purposeful state indication)
- **Estimated scope**: 2 files (`app/components/game/RuneMedallion.vue`, `app/components/game/ProgramBlock.vue`)

## Problem

1. **Small & flat appearance at UI sizes** (`app/components/game/RuneMedallion.vue:13-17`, `111-118`):
   In `/play`, `RuneMedallion` renders at `size="sm"` (`w-5 h-5`, 20×20px) with a flat `opacity="0.1"` inner circle. Compared to `docs/assets/art-direction/rune_system_grimoire.png`, the 3D carved slate coin rim, chiseled notches, bioluminescent radial dish lighting, and hot-core rune strokes are too dim and compressed to read clearly in the toolbox and program sequence.

```ts
// app/components/game/RuneMedallion.vue:4-17 — current
const props = withDefaults(
  defineProps<{
    family: "sequence" | "loop" | "condition" | "procedure";
    iterations?: number;
    size?: "sm" | "md";
  }>(),
  {
    iterations: 2,
    size: "md",
  },
);

const sizeClass = computed(() => (props.size === "sm" ? "w-5 h-5" : "w-8 h-8"));
```

2. **No execution state feedback on the medallion** (`app/components/game/ProgramBlock.vue:261,276,365`):
   When a block becomes `isActive` during robot execution, the outer `.stone-chip` highlights, while `RuneMedallion` remains static and dim.

```html
<!-- app/components/game/ProgramBlock.vue:261, 276, 365 — current -->
<RuneMedallion :family="commandMedallionFamily" size="sm" />
<RuneMedallion family="loop" :iterations="clampedIterations" size="sm" />
<RuneMedallion family="condition" size="sm" />
```

## Target

1. **Grimoire-faithful 3D carved slate coin** in `app/components/game/RuneMedallion.vue`:
   - `size="sm"` → `w-6 h-6` (24×24px); `size="md"` → `w-9 h-9` (36×36px).
   - Add optional prop `active?: boolean` (default `false`) and `showCount?: boolean` (default `false` so `sm` loop medallions stay clean like the grimoire without cramped 8.8px text; `AssetShowcase` or callers can opt in if desired).
   - Use Vue's `useId()` to generate a unique `<radialGradient>` ID per SVG instance (`dishGlowId`) so multiple medallions on `/play` never collide on SVG `url(#...)` references.
   - Deeper 3D cylindrical stone rim (`cy="20.2"`, `rx="15"`, `ry="14.2"`, `#101422` with `#090C14` outline and subtle vertical chiseled rim cracks), top slate face (`cy="16.2"`, `r="14.6"`, `#252E4C`), strong top-left slate catchlight (`#47587E`), 4 subtle outer rim nicks, recessed dish (`r="11.2"`, `#121726`) with radial bioluminescent glow (`opacity: 0.32` idle, `0.65` active).
   - Grimoire-accurate high-contrast glyphs with hot inner cores:
     - **Sequence**: Chunky rounded-tip beveled chevron (`>`) in `#5FD4AE` outer + `#8CE5C6` body + `#D1FAE5` hot inner ridge.
     - **Loop**: Coiled molten-amber Ouroboros serpent (`#F59E0B` body, `#FDE047` hot spine, recognizable dragon head with snout/horn/eye biting tapered tail) + equidistant glowing `#FEF08A` perimeter pips.
     - **Condition**: Sharp twin-winged forked arcane diamond (`#A855F7` outer, `#C084FC` mid, `#F3E8FF` hot core) with crisp central fissure.
     - **Procedure**: Nested concentric emerald shield (`#10B981` / `#34D399` outer crest, `#6EE7B7` inner shield, `#D1FAE5` central core emblem).

2. **Active Medallion Ignition CSS** (`app/components/game/RuneMedallion.vue`):

```css
.rune-medallion {
  transition:
    transform 160ms var(--ease-out),
    filter 160ms ease;
  transform-origin: center;
}

.rune-medallion__glow {
  transition: opacity 180ms var(--ease-out);
  opacity: 0.32;
}

.rune-medallion--active {
  animation: medallion-ignite 180ms var(--ease-out);
}

.rune-medallion--active .rune-medallion__glow {
  opacity: 0.72;
}

@keyframes medallion-ignite {
  0% {
    transform: scale(1);
  }
  45% {
    transform: scale(1.06);
  }
  100% {
    transform: scale(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .rune-medallion {
    transition: opacity 150ms ease;
  }

  .rune-medallion--active {
    animation: none;
  }
}
```

3. **Wire `:active="isActive"`** on all three `<RuneMedallion>` instances in `app/components/game/ProgramBlock.vue` (`L261`, `L276`, `L365`).

## Repo conventions to follow

- Shared motion tokens live in `app/assets/css/main.css:122-125` (`--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`).
- Reduced-motion opacity preservation exemplar: `app/components/game/assets/IsometricRobot.vue` (`@media (prefers-reduced-motion: reduce)` drops transforms while keeping opacity feedback).
- ESLint (`@antfu/eslint-config`) enforces multi-line attributes whenever an element has >1 attribute (`vue/max-attributes-per-line`).
- Use explicit Vue imports (`import { computed, useId } from 'vue'`).

## Steps

1. Update `app/components/game/RuneMedallion.vue`:
   - Import `useId` alongside `computed` from `'vue'`.
   - Add `active?: boolean` (default `false`) and `showCount?: boolean` (default `false`) to `defineProps`.
   - Update `sizeClass` so `'sm'` returns `'w-6 h-6'` and `'md'` returns `'w-9 h-9'`.
   - Generate `const dishGlowId = `rune-dish-glow-${useId()}`` and render `<defs><radialGradient :id="dishGlowId" cx="50%" cy="46%" r="54%">...</radialGradient></defs>` using `accentGlowColor` (`stop-opacity="0.95"` at 0%, `0.38` at 55%, `0` at 100%).
   - Upgrade the 3D stone coin base, rim cracks, outer nicks, recessed dish, and all 4 rune family glyphs (`sequence`, `loop`, `condition`, `procedure`) to match `docs/assets/art-direction/rune_system_grimoire.png`.
   - Gate the `<text>` inside `family === 'loop'` behind `v-if="showCount"`.
   - Add class `rune-medallion` and `:class="[sizeClass, { 'rune-medallion--active': active }]"` to the root `<svg>`, and `class="rune-medallion__glow"` to the radial dish glow circle.
   - Add `<style scoped>` with the exact CSS from Target above.
2. Update `app/components/game/ProgramBlock.vue`:
   - Pass `:active="isActive"` to `<RuneMedallion>` at lines 261, 276, and 365.

## Boundaries

- Do NOT modify `app/assets/css/main.css` or `app/components/builder/AssetShowcase.vue`.
- Do NOT change any `data-testid` attributes or block logic in `ProgramBlock.vue`.
- Do NOT add new dependencies.
- If lines in `RuneMedallion.vue` or `ProgramBlock.vue` have drifted from commit `1477deb`, STOP and report before editing.

## Verification

- **Mechanical**:
  - `PATH="/home/bertyn/.local/bin:/home/bertyn/.local/share/fnm/node-versions/v24.22.1/installation/bin:$PATH" NUXT_TELEMETRY_DISABLED=1 ./node_modules/.bin/eslint app/components/game/RuneMedallion.vue app/components/game/ProgramBlock.vue` → 0 errors.
  - `PATH="/home/bertyn/.local/bin:/home/bertyn/.local/share/fnm/node-versions/v24.22.1/installation/bin:$PATH" NUXT_TELEMETRY_DISABLED=1 ./node_modules/.bin/vue-tsc -p tsconfig.vitest.json --noEmit` → 0 errors.
  - `PATH="/home/bertyn/.local/bin:/home/bertyn/.local/share/fnm/node-versions/v24.22.1/installation/bin:$PATH" NUXT_TELEMETRY_DISABLED=1 ./node_modules/.bin/vitest run tests/components/ProgramBlock.spec.ts tests/components/GameEditor.test.ts` → all tests pass.
- **Feel check**:
  - Open `http://localhost:3001/builder` (`Assets → Médaillons`) and `http://localhost:3001/play`: confirm all 4 medallions read clearly as 3D carved slate coins with glowing bioluminescent wells at both `24px` (`sm`) and `36px` (`md`).
  - Run a program on `/play`: confirm each medallion ignites cleanly with a crisp `180ms` pulse and brighter dish glow as its block executes.
  - Enable `prefers-reduced-motion: reduce` in DevTools Rendering panel: confirm the scale pulse disappears while the dish glow opacity ramp still indicates the active step.
- **Done when**: Mechanical checks pass with 0 errors and visual + slow-motion feel checks confirm grimoire fidelity and ignition behavior.
