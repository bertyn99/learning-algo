import { describe, expect, it } from "vitest";
import { generateDailyTrial, rollDailyMode, shiftDateKey } from "../../../shared/engine/daily";
import { validateLevelRules } from "../../../shared/engine/levelValidator";

describe("Daily Ruin Trial Generator (SplitMix64 + Weighted Cooldown)", () => {
  it("produces identical levels for the same date and salt", () => {
    const a = generateDailyTrial("2026-12-22", "user-alpha");
    const b = generateDailyTrial("2026-12-22", "user-alpha");
    expect(a.roll).toEqual(b.roll);
    expect(a.level).toEqual(b.level);
  });

  it("produces distinct weighted rolls across different user salts", () => {
    const modesA = new Set<string>();
    const modesB = new Set<string>();
    const seqA: string[] = [];
    const seqB: string[] = [];

    for (let i = 0; i < 30; i += 1) {
      const date = shiftDateKey("2026-01-01", i);
      const rA = rollDailyMode(date, "salt-one");
      const rB = rollDailyMode(date, "salt-two");
      modesA.add(rA.mode);
      modesB.add(rB.mode);
      seqA.push(rA.mode);
      seqB.push(rB.mode);
    }

    expect(seqA).not.toEqual(seqB);
    expect(modesA.size).toBe(3);
    expect(modesB.size).toBe(3);
  });

  it("reduces probability of a mode immediately after it appears (7-day rolling decay)", () => {
    let sawCooldownDrop = false;
    for (let i = 0; i < 30; i += 1) {
      const date = shiftDateKey("2026-03-01", i);
      const r = rollDailyMode(date, "decay-check");
      const yesterday = r.recentHistory[0]?.mode;
      if (!yesterday) continue;
      const w = r.weights.find((x) => x.mode === yesterday);
      if (w && w.adjustedWeight < w.baseWeight) {
        sawCooldownDrop = true;
        break;
      }
    }
    expect(sawCooldownDrop).toBe(true);
  });

  it("passes full validateLevelRules() across 365 consecutive dates x 3 salts", () => {
    const salts = ["alpha", "bravo", "charlie"];
    const seenModes = new Set<string>();

    for (const salt of salts) {
      for (let day = 0; day < 365; day += 1) {
        const dateKey = shiftDateKey("2026-01-01", day);
        const { level, roll } = generateDailyTrial(dateKey, salt);
        seenModes.add(roll.mode);

        const report = validateLevelRules(level);
        if (!report.valid) {
          throw new Error(
            `Daily ${dateKey} (${salt}, ${roll.mode}) failed: ${JSON.stringify(report.issues)}`,
          );
        }
        expect(report.valid).toBe(true);
        expect(report.antiHardcodePassed).toBe(true);
      }
    }

    expect(seenModes).toEqual(new Set(["reverse_replay", "veiled_sanctum", "echo_probe"]));
  });
});
