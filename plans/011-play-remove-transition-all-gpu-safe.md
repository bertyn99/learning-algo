# 011 — Replace transition-all with GPU-safe transitions in play.vue

- **Status**: DONE
- **Commit**: 5531e5c
- **Severity**: HIGH
- **Category**: Performance
- **Estimated scope**: 1 file (`app/pages/play.vue`), 3 lines

## Problem

Three persistent layout containers and controls in `app/pages/play.vue` still use Tailwind's `transition-all`:

```html
<!-- app/pages/play.vue:773-776 — current -->
<aside
  data-testid="program-aside"
  class="min-w-0 flex flex-col border-t-2 lg:border-t-0 lg:border-l-2 border-[#252E4C] bg-[#141928]/95 min-h-0 transition-all duration-200"
```

```html
<!-- app/pages/play.vue:793 — current -->
class="flex-1 lg:flex-none flex items-center justify-center gap-2 px-3 py-1.5 rounded-md border border-[#3E4C6E] bg-[#0E111B] text-stone-200 hover:border-[var(--world-accent)] hover:text-[var(--world-accent)] hover:bg-[var(--world-accent)]/5 active:bg-[var(--world-accent)]/10 font-mono font-bold text-[10px] uppercase tracking-wider cursor-pointer transition-all max-sm:min-h-11"
```

```html
<!-- app/pages/play.vue:1069-1072 — current -->
<section
  data-testid="fullscreen-command-dock"
  class="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col gap-2 transition-all duration-200"
```

Using `transition-all` on `program-aside` and `fullscreen-command-dock` forces the browser to interpolate layout properties (`width`, `height`, `max-height`, `flex-basis`) on the main thread during every drawer collapse/expand and every responsive viewport resize (causing sluggish reflows and layout lag when transitioning between desktop `1280×800` and mobile `390×844`). On `toggle-program-collapse-btn`, `transition-all` also animates layout/padding instead of only visual properties.

## Target

Replace every `transition-all` in `app/pages/play.vue` with targeted visual-only transitions and explicit reduced-motion handling:

```html
<!-- app/pages/play.vue:775 — target -->
<aside
  data-testid="program-aside"
  class="min-w-0 flex flex-col border-t-2 lg:border-t-0 lg:border-l-2 border-[#252E4C] bg-[#141928]/95 min-h-0 transition-[background-color,border-color] duration-150 motion-reduce:transition-none"
```

```html
<!-- app/pages/play.vue:793 — target -->
class="flex-1 lg:flex-none flex items-center justify-center gap-2 px-3 py-1.5 rounded-md border border-[#3E4C6E] bg-[#0E111B] text-stone-200 hover:border-[var(--world-accent)] hover:text-[var(--world-accent)] hover:bg-[var(--world-accent)]/5 active:bg-[var(--world-accent)]/10 active:scale-[0.97] font-mono font-bold text-[10px] uppercase tracking-wider cursor-pointer transition-[transform,color,border-color,background-color] duration-150 ease-[var(--ease-out)] motion-reduce:transition-colors motion-reduce:active:scale-100 max-sm:min-h-11"
```

```html
<!-- app/pages/play.vue:1071 — target -->
<section
  data-testid="fullscreen-command-dock"
  class="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col gap-2 transition-opacity duration-150 ease-[var(--ease-out)] motion-reduce:transition-none"
```

## Repo conventions to follow

- `plans/006-toolbox-and-block-gpu-transitions-and-press.md` established the repo convention of eliminating all `transition-all` in favor of explicit property lists and `var(--ease-out)` (`cubic-bezier(0.23, 1, 0.32, 1)` in `app/assets/css/main.css:123`).
- `app/pages/play.vue:809, 854, 1089` already use `transition-colors` on sibling buttons.

## Steps

1. Edit `app/pages/play.vue:775`: replace `transition-all duration-200` on `<aside data-testid="program-aside">` with `transition-[background-color,border-color] duration-150 motion-reduce:transition-none`.
2. Edit `app/pages/play.vue:793`: replace `transition-all` on `<button data-testid="toggle-program-collapse-btn">` with `active:scale-[0.97] transition-[transform,color,border-color,background-color] duration-150 ease-[var(--ease-out)] motion-reduce:transition-colors motion-reduce:active:scale-100`.
3. Edit `app/pages/play.vue:1071`: replace `transition-all duration-200` on `<section data-testid="fullscreen-command-dock">` with `transition-opacity duration-150 ease-[var(--ease-out)] motion-reduce:transition-none`.
4. Run `grep -n "transition-all" app/pages/play.vue` and verify zero matches remain.

## Boundaries

- Do NOT alter layout sizing classes (`w-full`, `lg:w-[340px]`, `xl:w-[360px]`, `max-h-[68vh]`, `w-[min(94vw,820px)]`) or collapse state logic in `app/pages/play.vue`.
- Do NOT touch unrelated pages (`app/app.vue`, `app/pages/index.vue`).
- Do NOT add new dependencies.

## Verification

- **Mechanical**:
  ```bash
  export PATH="/home/bertyn/.local/share/fnm/node-versions/v24.22.2/installation/bin:$PATH"
  grep -n "transition-all" app/pages/play.vue && exit 1 || echo "clean"
  ./node_modules/.bin/oxlint app/pages/play.vue
  ./node_modules/.bin/tsrs -b --noEmit --runExternalCode
  ```
  Expected: `clean`, 0 lint warnings/errors, exit 0 typecheck.
- **Feel check**: open `/play` in Chrome DevTools Performance/Animations panel:
  - Toggle `Afficher le programme` / `Masquer` in normal layout and `dock-expand-btn` in fullscreen layout: collapse/expand snaps cleanly with zero width/height interpolation jank.
  - Resize viewport live from `1280×800` to `390×844` and back: `program-aside` snaps immediately to full-width bottom sheet instead of sliding awkwardly from the right.
  - Click `Afficher le programme` at 10% animation speed: subtle `scale(0.97)` press compression triggers on `:active`, disabled under `prefers-reduced-motion: reduce`.
- **Done when**: zero `transition-all` classes exist in `app/pages/play.vue` and resize/collapse triggers no layout-property transitions in DevTools.
