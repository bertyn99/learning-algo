import type { ProgramBlock } from "#shared/schemas/level.zod";
import { useDebounceFn } from "@vueuse/core";
import { z } from "zod";
import { ProgramBlockSchema } from "#shared/schemas/level.zod";

const DRAFTS_STORAGE_KEY = "algorune_program_drafts_v1";

const DraftEntrySchema = z.object({
  program: z.array(ProgramBlockSchema),
  proc1: z.array(ProgramBlockSchema).default([]),
});

type DraftMap = Record<string, { program: ProgramBlock[]; proc1: ProgramBlock[] }>;

function readAllDrafts(): DraftMap {
  if (typeof window === "undefined" || !window.localStorage) {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(DRAFTS_STORAGE_KEY);
    if (!raw) {
      return {};
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const valid: DraftMap = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      const res = DraftEntrySchema.safeParse(v);
      if (res.success) {
        valid[k] = res.data;
      }
    }
    return valid;
  } catch {
    return {};
  }
}

function writeAllDrafts(drafts: DraftMap): void {
  if (typeof window === "undefined" || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(drafts));
  } catch {
    // Ignore quota or private-browsing storage errors
  }
}

/**
 * Persists per-level program drafts (main + P1) locally in localStorage.
 */
export function useProgramDrafts() {
  const loadDraft = (
    levelId: number,
  ): { program: ProgramBlock[]; proc1: ProgramBlock[] } | null => {
    if (levelId >= 90) {
      return null;
    }
    const drafts = readAllDrafts();
    return drafts[String(levelId)] ?? null;
  };

  const saveDraftImmediate = (
    levelId: number,
    program: ProgramBlock[],
    proc1: ProgramBlock[],
  ): void => {
    if (levelId >= 90) {
      return;
    }
    const drafts = readAllDrafts();
    if (program.length === 0 && proc1.length === 0) {
      delete drafts[String(levelId)];
    } else {
      drafts[String(levelId)] = {
        program: JSON.parse(JSON.stringify(program)) as ProgramBlock[],
        proc1: JSON.parse(JSON.stringify(proc1)) as ProgramBlock[],
      };
    }
    writeAllDrafts(drafts);
  };

  const saveDraft = useDebounceFn(saveDraftImmediate, 200);

  return {
    loadDraft,
    saveDraft,
    saveDraftImmediate,
  };
}
