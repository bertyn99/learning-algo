# UI Design Guideline: Mystic Bioluminescent Monolith Ruins

This guideline outlines the UI design system for **Algorune**, aligned with [ART_DIRECTION.md](./ART_DIRECTION.md) — hand-inked dark outlines, matte carved stone surfaces, crisp architectural block geometry, and bioluminescent rune accents.

---

## 1. Color Palette

The theme uses matte dark slate surfaces (`#0E111B` / `#181D2E`) — never pure `#000000` and never glossy gradients — paired with high-contrast bioluminescent rune accents.

### Core Surfaces & Accents

| Semantic Role             | Token / Name    | HEX       | Usage                                                 |
| ------------------------- | --------------- | --------- | ----------------------------------------------------- |
| **Canvas**                | Stone 950       | `#0E111B` | Main app background, recessed code/program wells      |
| **Card / Panel**          | Stone 900       | `#181D2E` | Carved stone panels, cards, headers                   |
| **Border (Idle)**         | Stone 800       | `#252E4C` | Structural borders, dividers, elevated stone edges    |
| **Border (Hover)**        | Stone 700       | `#3E4C6E` | Interactive stone borders, secondary outlines         |
| **Ink Outline**           | Deep Ink        | `#0B0E17` | Hand-inked outlines and tactile chip bottom lips      |
| **Primary (Sequence)**    | Mint 300        | `#8CE5C6` | Primary CTAs, active robot/sequence glow, `O(1)` seal |
| **Secondary (Condition)** | Violet 400      | `#C084FC` | Conditional runes (`IF_RUNE`), secondary accents      |
| **Loop / Warning**        | Amber 500       | `#F59E0B` | Loop runes (`REPEAT`), warnings, `O(n)` seal          |
| **Procedure / Success**   | Emerald 400     | `#34D399` | Procedure (`P1`) runes, completed beacons             |
| **Error**                 | Coral / Red 400 | `#F87171` | Destructive actions, execution errors                 |

### World-Reactive Accents

Each of the four Ruin Worlds defined in `app/data/worlds.ts` provides a subtle bioluminescent tint for stage atmosphere and active accents:

| World                                         | Primary Accent            | Secondary Accent          |
| --------------------------------------------- | ------------------------- | ------------------------- |
| **Abyssal Sanctum** (`abyssal-sanctum`)       | `#8CE5C6` (Seafoam Mint)  | `#C084FC` (Arcane Violet) |
| **Ember Forge** (`ember-forge`)               | `#F59E0B` (Molten Amber)  | `#FDE047` (Solar Core)    |
| **Astral Observatory** (`astral-observatory`) | `#C084FC` (Astral Violet) | `#38BDF8` (Prism Cyan)    |
| **Sunken Jade** (`sunken-jade`)               | `#34D399` (Emerald Glow)  | `#E9C46A` (Ancient Gold)  |

---

## 2. Typography

Configured in `app/assets/css/main.css` via `@fontsource-variable/*`:

- **Display / Headers (`font-display`)**: `Space Grotesk` — Level titles, world headers, primary CTA labels.
- **UI & Instructions (`font-sans`)**: `Outfit` — General UI copy, 1-line objectives, companion guidance (clear legibility for FR/EN expansion).
- **Code, Timers & Runes (`font-mono tabular-nums`)**: `JetBrains Mono` — Command labels, `0/5` counters, `Par` markers, timers, generated code, Big-O seals.

---

## 3. Visual Style & Geometry

### Carved-Block Geometry

- **Border Radius**: `rounded-lg` (`8px`) for panels and recessed program wells; `rounded-md` (`6px`) for tactile buttons and rune chips. Avoid bubbly `rounded-3xl` / `rounded-full` containers on game chrome.
- **Border Width**: `2px` (`border-2`) for primary stone panels and wells to create a distinct carved-block silhouette.
- **Matte Depth**: Use subtle top-edge inner highlights (`inset 0 1px 0 rgba(255, 255, 255, 0.04)`) and grounded dark shadows (`rgba(7, 9, 15, 0.75)`) instead of neon bloom or glossy gradients.

### Programming Blocks & Tactile Chips

- **No Scratch Jigsaw Notches**: Blocks use sleek carved-stone hardware chips (`.stone-chip`) with `#0B0E17` inked borders, a `border-b-[3px]` physical bottom lip, monospace labels, and vertical left bracket rails for nested containers (`REPEAT`, `IF_RUNE`, `P1`).
- **Rune Family Classes**: `.border-rune-mint` (Sequence), `.border-rune-amber` (Loop), `.border-rune-violet` (Condition), `.border-rune-emerald` (Procedure).
- **Colorblind-Safe Redundancy**: Sensor and link runes always pair color with geometric glyphs (`○`, `△`, `◇`, `⬡`).

### Buttons

- **Primary (`color="primary"`)**: Solid Seafoam Mint (`#8CE5C6`) with `#0E111B` dark ink text and `border-b-[3px] border-mint-500`. Disabled states use matte `#1E253A` stone with `#6B7CA3` text (never low-opacity muddy teal).
- **Secondary / Outline**: `#181D2E` carved surface with `#252E4C` / `#3E4C6E` border, shifting to `--world-accent` or `mint-300` / `violet-400` on hover.

---

## 4. Nuxt UI Implementation

### App Config & CSS Variables

Theme colors are mapped in `app/app.config.ts` (`primary: 'mint'`, `secondary: 'violet'`, `neutral: 'stone'`) and overridden in `app/assets/css/main.css`:

```css
:root {
  --ui-primary: var(--color-mint-300);
  --ui-secondary: var(--color-violet-400);
  --ui-neutral: var(--color-stone-800);
  --ui-radius: 0.5rem;
  --ui-bg: #0e111b;
  --ui-text: #e6ecf5;
  --ui-card-bg: #181d2e;
  --ui-card-border: #252e4c;
}
```

### Component Usage

- Use `<UButton color="primary">` for primary Seafoam Mint actions.
- Use `<UButton color="secondary">` for Arcane Violet secondary actions.
- Use `.stone-card` (`#181D2E` background, `#252E4C` border) for carved stone panels and `.stone-chip` for tactile command keys.

### Viewport Camera Pill (`GameViewport.vue`)

- **Compact 3-Icon Layout:** `↺  🔍  ↻` (`data-testid="camera-rotate-pill"`), plus the overview/follow-cam toggle only on large boards (`gridWidth >= 14 || gridHeight >= 10`).
- **Origin-Aware Zoom Popover:** Clicking the center loupe opens a centered popover (`origin-bottom`) with `75% / 100% / 125% / 150% / 200% / 250%` presets, `±25%` step buttons, a 1:1 drag-scrub handle on the `%` readout (with rubber-banding past bounds and tap-to-reset to `100%`), and a contextual angle reset button (`90° → 0°`) shown only when rotated.
- **Active State & Accessibility:** The loupe highlights in `--world-accent` with a subtle status dot when zoom ≠ `100%` or rotation ≠ `0°`; tooltips/`aria-label`s expose exact angle and zoom. Respects `prefers-reduced-motion` (`motion-reduce:transition-none`).
- **Implementation:** Uses VueUse composables (`useResizeObserver`, `useDebounceFn`, `onClickOutside`, `onKeyStroke("Escape", ...)`) for clean lifecycle management and debounced parent zoom syncing.

### Black-Box Bar & Daily Session Chrome (`BlackBoxBar.vue`, `play.vue`)

- **Both Viewports:** `BlackBoxBar` renders above the stage in normal mode and as a compact floating strip below the zone plaque in fullscreen mode.
- **Localized Badges & Modes:** Mode labels (`Replay Inversé`, `Sanctuaire Voilé`, `Écho Sondeur`) and session badges (`DÉFI` / `DAILY` / `CUSTOM`) come from `i18n/locales/{fr,en}.json` (`blackBox.*`) and are driven by `store.sessionMode` rather than numeric level ID thresholds.
