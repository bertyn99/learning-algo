import type { ProgramBlock } from "#shared/schemas/level.zod";
import { useDebounceFn } from "@vueuse/core";
import { toRaw } from "vue";
import { z } from "zod";
import { ProgramBlockSchema } from "#shared/schemas/level.zod";

const DRAFTS_STORAGE_KEY = "algorune_program_drafts_v1";
const MAX_DAILY_DRAFTS = 7;
const MAX_ECHO_DRAFTS = 14;

function cloneBlocks(blocks: ProgramBlock[]): ProgramBlock[] {
  return structuredClone(toRaw(blocks));
}

function pruneOldEphemeralDrafts(drafts: DraftMap): void {
  const dailyKeys = Object.keys(drafts)
    .filter((k) => /^daily:\d{4}-\d{2}-\d{2}$/.test(k))
    .sort();
  while (dailyKeys.length > MAX_DAILY_DRAFTS) {
    const oldest = dailyKeys.shift();
    if (oldest) {
      delete drafts[oldest];
    }
  }

  const echoKeys = Object.keys(drafts)
    .filter((k) => /^echo:\d{4}-\d{2}-\d{2}:[a-z0-9_]+$/.test(k))
    .sort();
  while (echoKeys.length > MAX_ECHO_DRAFTS) {
    const oldest = echoKeys.shift();
    if (oldest) {
      delete drafts[oldest];
    }
  }
}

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
        program: cloneBlocks(program),
        proc1: cloneBlocks(proc1),
      };
    }
    writeAllDrafts(drafts);
  };

  const loadDraftByKey = (
    draftKey: string,
  ): { program: ProgramBlock[]; proc1: ProgramBlock[] } | null => {
    const drafts = readAllDrafts();
    return drafts[draftKey] ?? null;
  };

  const saveDraftByKeyImmediate = (
    draftKey: string,
    program: ProgramBlock[],
    proc1: ProgramBlock[],
  ): void => {
    const drafts = readAllDrafts();
    if (program.length === 0 && proc1.length === 0) {
      delete drafts[draftKey];
    } else {
      drafts[draftKey] = {
        program: cloneBlocks(program),
        proc1: cloneBlocks(proc1),
      };
      if (draftKey.startsWith("daily:") || draftKey.startsWith("echo:")) {
        pruneOldEphemeralDrafts(drafts);
      }
    }
    writeAllDrafts(drafts);
  };

  const saveDraft = useDebounceFn(saveDraftImmediate, 200);
  const saveDraftByKey = useDebounceFn(saveDraftByKeyImmediate, 200);

  return {
    loadDraft,
    saveDraft,
    saveDraftImmediate,
    loadDraftByKey,
    saveDraftByKey,
    saveDraftByKeyImmediate,
  };
}
