import type { BarkRule, BarkSurface } from "../schemas/narrative.zod";
import type { NarrativeFacts } from "./dialogue";
import { evaluateCondition } from "./dialogue";

export const BARK_MAX_TEXT_CHARS = 140;

export interface BarkSelectionContext {
  surface: BarkSurface;
  facts: NarrativeFacts;
  seenBarks: ReadonlySet<string>;
  runCount: number;
  lastShownRunById: Readonly<Record<string, number>>;
}

/**
 * Priority + cooldown + once-flag contextual bark selector (storylet pattern).
 * Deterministic tie-breaking by declaration order.
 */
export function selectBark(rules: readonly BarkRule[], ctx: BarkSelectionContext): BarkRule | null {
  let best: BarkRule | null = null;

  for (const rule of rules) {
    if (rule.surface !== ctx.surface) continue;
    if (rule.once && ctx.seenBarks.has(rule.id)) continue;

    if (rule.cooldownRuns !== undefined && rule.cooldownRuns > 0) {
      const lastRun = ctx.lastShownRunById[rule.id];
      if (lastRun !== undefined && ctx.runCount - lastRun < rule.cooldownRuns) {
        continue;
      }
    }

    if (!evaluateCondition(rule.when, ctx.facts)) continue;

    if (!best || rule.priority > best.priority) {
      best = rule;
    }
  }

  return best;
}

/**
 * Validates bark rules for unique IDs, bilingual completeness, and length budgets.
 */
export function validateBarkRules(rules: readonly BarkRule[]): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();

  for (const rule of rules) {
    if (ids.has(rule.id)) {
      errors.push(`[bark/${rule.id}] Duplicate bark ID`);
    }
    ids.add(rule.id);

    for (const lang of ["fr", "en"] as const) {
      const text = rule.text[lang]?.trim() ?? "";
      if (!text) {
        errors.push(`[bark/${rule.id}] Missing ${lang} text`);
      } else if (text.length > BARK_MAX_TEXT_CHARS) {
        errors.push(
          `[bark/${rule.id}] ${lang} text exceeds ${BARK_MAX_TEXT_CHARS} chars (${text.length})`,
        );
      }
    }
  }

  return errors;
}
