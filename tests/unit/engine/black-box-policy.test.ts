import { describe, expect, it } from "vitest";
import { getDdaPolicy } from "../../../shared/engine/dda";
import { mergeProgressSaves } from "../../../shared/engine/progressMerge";
import { createDefaultProgressSave } from "../../../shared/schemas/progress.zod";

describe("Black-Box DDA Policy & Progress Merge", () => {
  it("uses 2-fail scaffolding on campaign and 3-4 fail progressive unveil on Black-Box", () => {
    const campaign = getDdaPolicy({});
    expect(campaign.debuggerThreshold).toBe(2);
    expect(campaign.revealHintThreshold).toBe(2);
    expect(campaign.unveilDescriptionThreshold).toBeNull();

    const blackBox = getDdaPolicy({
      blackBox: {
        mode: "reverse_replay",
        hideDescription: true,
        veiledFeatures: [],
        visibleEchoIds: ["e1", "e2"],
        showTargetPreview: true,
      },
    });
    expect(blackBox.debuggerThreshold).toBe(2);
    expect(blackBox.revealHintThreshold).toBe(3);
    expect(blackBox.highlightGlyphThreshold).toBe(3);
    expect(blackBox.unveilDescriptionThreshold).toBe(4);
  });

  it("merges dailySalt deterministically and dailyHistory losslessly", () => {
    const local = createDefaultProgressSave();
    local.dailySalt = "salt-b";
    local.dailyHistory = {
      "2026-12-22": {
        mode: "reverse_replay",
        stars: 2,
        score: 950,
        commands: 6,
        steps: 10,
        probesUsed: 3,
        runicSeals: [],
        completedAt: "2026-12-22T10:00:00Z",
      },
    };

    const remote = createDefaultProgressSave();
    remote.dailySalt = "salt-a";
    remote.dailyHistory = {
      "2026-12-22": {
        mode: "reverse_replay",
        stars: 3,
        score: 1200,
        commands: 5,
        steps: 9,
        probesUsed: 1,
        runicSeals: ["compact"],
        sealEarned: "O(n)",
        completedAt: "2026-12-22T12:00:00Z",
      },
    };

    const merged = mergeProgressSaves(local, remote);
    expect(merged.dailySalt).toBe("salt-a");
    expect(merged.dailyHistory["2026-12-22"]?.stars).toBe(3);
    expect(merged.dailyHistory["2026-12-22"]?.probesUsed).toBe(1);
    expect(merged.dailyHistory["2026-12-22"]?.sealEarned).toBe("O(n)");
    expect(merged.dailyHistory["2026-12-22"]?.runicSeals).toContain("compact");
  });
});
