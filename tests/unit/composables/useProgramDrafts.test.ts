import { beforeEach, describe, expect, it } from "vitest";
import { useProgramDrafts } from "~/composables/game/useProgramDrafts";

describe("useProgramDrafts", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("prunes old daily and echo drafts while preserving campaign drafts", () => {
    const { saveDraftImmediate, saveDraftByKeyImmediate, loadDraft, loadDraftByKey } =
      useProgramDrafts();
    const sample = [{ id: "b1", type: "COMMAND" as const, command: "MOVE" as const }];

    saveDraftImmediate(1, sample, []);

    for (let day = 1; day <= 9; day += 1) {
      const dd = String(day).padStart(2, "0");
      saveDraftByKeyImmediate(`daily:2026-12-${dd}`, sample, []);
    }
    expect(loadDraftByKey("daily:2026-12-01")).toBeNull();
    expect(loadDraftByKey("daily:2026-12-02")).toBeNull();
    expect(loadDraftByKey("daily:2026-12-09")).not.toBeNull();

    for (let day = 1; day <= 16; day += 1) {
      const dd = String(day).padStart(2, "0");
      saveDraftByKeyImmediate(`echo:2026-12-${dd}:if_rune`, sample, []);
    }
    expect(loadDraftByKey("echo:2026-12-01:if_rune")).toBeNull();
    expect(loadDraftByKey("echo:2026-12-02:if_rune")).toBeNull();
    expect(loadDraftByKey("echo:2026-12-16:if_rune")).not.toBeNull();
    expect(loadDraft(1)).not.toBeNull();
  });
});
