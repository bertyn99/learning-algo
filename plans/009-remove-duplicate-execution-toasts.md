# 009 — Remove duplicate execution WIN/FAIL toasts replaced by SanctumCompanion

- **Status**: DONE
- **Commit**: 1477deb
- **Severity**: HIGH
- **Category**: UX feedback & duplicate UI removal
- **Estimated scope**: 1 file (`app/composables/game/useExecution.ts`)

## Problem

When a run fails or wins on `/play`, **two** feedback popups appear simultaneously:

1. The `SanctumCompanion` speech bubble at bottom-left (`CONSEIL DU SANCTUAIRE` with localized fail reason, DDA hints, `RÉESSAYER`, and `Déboguer` actions; or golden WIN celebration + `VictorySlab`).
2. The legacy Nuxt UI toast at bottom-right (`Oups ! Le robot ne peut pas aller par là...` / `Victoire !`) triggered by `useExecution.ts`.

```ts
// app/composables/game/useExecution.ts:169-171 — current
if (!result.ok) {
  toast.add(getFailToastContent(result.reason, t));
}

// app/composables/game/useExecution.ts:251-256 — current
toast.add({
  title: t("toasts.winTitle"),
  description: t("toasts.winDesc"),
  color: "success",
  icon: "i-ph-trophy",
});

// app/composables/game/useExecution.ts:265-266 — current
store.setStatus("FAIL");
toast.add(getFailToastContent(simResult.failReason, t));
```

## Target

- Remove the legacy `WIN` and `FAIL` `toast.add(...)` calls in `app/composables/game/useExecution.ts` (`L170`, `L251-256`, `L266`) and the now-unused `getFailToastContent` helper (along with any unused fail/win toast fallback keys in `useExecution.ts` if not referenced elsewhere in that file).
- **Keep** the `emptyProgram` warning toasts (`L349`, `L406`) because those occur before any run starts (when `store.status` stays `IDLE` and `SanctumCompanion` does not pop open).

## Repo conventions to follow

- `SanctumCompanion.vue` is the single source of truth for `WIN` and `FAIL` execution feedback on `/play`.
- Maintain strict TypeScript and `@antfu/eslint-config` (no unused functions, variables, or imports).

## Steps

1. Inspect lines 1–120 of `app/composables/game/useExecution.ts` to locate `getFailToastContent` and its helper types/keys.
2. In `app/composables/game/useExecution.ts`:
   - Remove `toast.add(getFailToastContent(result.reason, t))` (`L169-171`).
   - Remove the `WIN` `toast.add({ title: t('toasts.winTitle'), ... })` block (`L251-256`).
   - Remove `toast.add(getFailToastContent(simResult.failReason, t))` (`L266`).
   - Remove `getFailToastContent` and any unused imports (e.g., `FailReason` if no longer referenced in `useExecution.ts`).
   - Keep `useToast()` and both `emptyProgram` `toast.add(...)` calls (`L349`, `L406`).

## Boundaries

- Do NOT modify `SanctumCompanion.vue`, `GameEditor.vue`, `ProgramBlock.vue`, or `builder.vue` toasts.
- Do NOT change `store.setLastRunResult`, `store.incrementConsecutiveFails`, `store.setStatus`, or `progressStore.trackEvent` calls in `useExecution.ts`.

## Verification

- **Mechanical**:
  - `PATH="/home/bertyn/.local/bin:/home/bertyn/.local/share/fnm/node-versions/v24.22.1/installation/bin:$PATH" NUXT_TELEMETRY_DISABLED=1 ./node_modules/.bin/eslint app/composables/game/useExecution.ts` → 0 errors.
  - `PATH="/home/bertyn/.local/bin:/home/bertyn/.local/share/fnm/node-versions/v24.22.1/installation/bin:$PATH" NUXT_TELEMETRY_DISABLED=1 ./node_modules/.bin/vue-tsc -p tsconfig.vitest.json --noEmit` → 0 errors.
  - `PATH="/home/bertyn/.local/bin:/home/bertyn/.local/share/fnm/node-versions/v24.22.1/installation/bin:$PATH" NUXT_TELEMETRY_DISABLED=1 ./node_modules/.bin/vitest run tests/unit/composables/useExecution.test.ts` (or `tests/unit/composables/`) → all tests pass.
- **Feel check**:
  - On `http://localhost:3001/play`, run a failing program (e.g. `AVANCER` × 4): confirm **only** `SanctumCompanion` opens at bottom-left, with zero duplicate red toast at bottom-right.
  - Run a winning program (`AVANCER`, `AVANCER`, `ALLUMER`): confirm **only** `VictorySlab` + `SanctumCompanion` celebrate, with zero duplicate green toast.
  - Click `EXÉCUTER` with an empty program: confirm the `emptyProgram` warning toast still appears.
- **Done when**: Mechanical checks pass and `/play` shows a single unified feedback surface on WIN and FAIL.
