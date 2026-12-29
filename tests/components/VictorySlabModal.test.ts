import type { ScoreEvaluation } from "#shared/engine/scoring";
import type { Level } from "#shared/schemas/level.zod";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { MASTERY_RANKS } from "#shared/engine/mastery";
import { beforeEach, describe, expect, it } from "vitest";
import VictorySlabModal from "~/components/game/VictorySlabModal.vue";
import { useOverlayStack } from "~/composables/useOverlayStack";

const sampleLevel: Level = {
  schemaVersion: 2,
  id: 1,
  code: "1.1",
  worldId: "abyssal-sanctum",
  title: { fr: "Éveil Abyssal", en: "Abyssal Awakening" },
  description: { fr: "Allumez la balise.", en: "Light the beacon." },
  topology: { archetype: "lanes", lanes: 1, floors: 1, gridWidth: 3, gridHeight: 1 },
  start: { x: 0, y: 0, floor: 0, dir: "E" },
  goals: [{ id: "g1", x: 1, y: 0, floor: 0, initialLit: false, targetLit: true, optional: false }],
  layout: [
    { x: 0, y: 0, floor: 0, type: "ground", height: 0, strictGate: false, probeMode: false },
    { x: 1, y: 0, floor: 0, type: "ground", height: 0, strictGate: false, probeMode: false },
  ],
  lightMode: "ignite_only",
  winCondition: { mode: "all_lit" },
  maxCommands: 5,
  availableBlocks: ["MOVE", "LIGHT"],
  sealRules: [
    {
      kind: "swift",
      bigOBadge: "O(1)",
      maxCommands: 2,
      maxSteps: 4,
      tooltip: {
        fr: "Temps constant : la solution ne dépend pas de la taille.",
        en: "Constant time: solution does not scale with input size.",
      },
    },
  ],
  sampleSolutions: [],
};

const earnedEvaluation: ScoreEvaluation = {
  totalScore: 1300,
  breakdown: { base: 500, blocksBonus: 300, stepsBonus: 300, optionalBonus: 0, timeBonus: 200 },
  stars: 3,
  rank: "S",
  runicSeals: ["swift"],
  earnedSeal: "O(1)",
};

const lockedEvaluation: ScoreEvaluation = {
  totalScore: 910,
  breakdown: { base: 500, blocksBonus: 180, stepsBonus: 150, optionalBonus: 0, timeBonus: 80 },
  stars: 2,
  rank: "B",
  runicSeals: [],
};

const globalStubs = {
  UIcon: true,
  UButton: { template: '<button type="button"><slot /></button>' },
  Transition: false,
};

describe("victorySlabModal", () => {
  let pinia = createPinia();

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    useOverlayStack().closeAll();
  });

  it("does not render dialog when open is false", () => {
    const wrapper = mount(VictorySlabModal, {
      props: { open: false, level: sampleLevel, evaluation: earnedEvaluation },
      global: { plugins: [pinia], stubs: globalStubs },
    });

    expect(wrapper.find('[role="dialog"]').exists()).toBe(false);
    expect(useOverlayStack().isOpen("victory-slab")).toBe(false);
  });

  it("renders stars, rank, score breakdown, and earned Big-O seal when open", () => {
    const wrapper = mount(VictorySlabModal, {
      props: {
        open: true,
        level: sampleLevel,
        evaluation: earnedEvaluation,
        elapsedSec: 12,
        hasNextLevel: true,
      },
      global: { plugins: [pinia], stubs: globalStubs },
    });

    const dialog = wrapper.find('[role="dialog"]');
    expect(dialog.exists()).toBe(true);
    expect(dialog.attributes("aria-modal")).toBe("true");
    expect(wrapper.findAll('[data-star-earned="true"]')).toHaveLength(3);
    expect(wrapper.find('[data-testid="victory-rank"]').text()).toBe("S");
    expect(wrapper.find('[data-testid="victory-total-score"]').text()).toBe("1300");
    expect(wrapper.text()).toContain("500");
    expect(wrapper.text()).toContain("+300");
    expect(wrapper.text()).toContain("+200");
    expect(wrapper.text()).toContain("00:12");
    expect(wrapper.find('[data-testid="victory-seal-badge"]').text()).toBe("O(1)");
    expect(wrapper.text()).toContain("Temps constant");
  });

  it("renders locked seal state with requirements when earnedSeal is absent", () => {
    const wrapper = mount(VictorySlabModal, {
      props: { open: true, level: sampleLevel, evaluation: lockedEvaluation, hasNextLevel: false },
      global: { plugins: [pinia], stubs: globalStubs },
    });

    expect(wrapper.findAll('[data-star-earned="true"]')).toHaveLength(2);
    expect(wrapper.findAll('[data-star-earned="false"]')).toHaveLength(1);
    expect(wrapper.find('[data-testid="victory-rank"]').text()).toBe("B");
    expect(wrapper.find('[data-testid="victory-seal-badge"]').text()).toBe("O(1)");
    expect(wrapper.text()).toContain("≤ 2 blocs");
    expect(wrapper.text()).toContain("≤ 4 étapes");
  });

  it("emits next, replay, inspect-trace, and close events from action buttons", async () => {
    const wrapper = mount(VictorySlabModal, {
      props: { open: true, level: sampleLevel, evaluation: earnedEvaluation, hasNextLevel: true },
      global: { plugins: [pinia], stubs: globalStubs },
    });

    const buttons = wrapper.findAll("button");
    const closeBtn = buttons.find((b) => b.attributes("aria-label") === "Fermer");
    const inspectBtn = buttons.find((b) => b.text().includes("Inspecter la trace"));
    const replayBtn = buttons.find((b) => b.text().includes("Rejouer"));
    const nextBtn = buttons.find((b) => b.text().includes("Niveau suivant"));

    await inspectBtn?.trigger("click");
    await replayBtn?.trigger("click");
    await nextBtn?.trigger("click");
    await closeBtn?.trigger("click");

    expect(wrapper.emitted("inspect-trace")).toHaveLength(1);
    expect(wrapper.emitted("replay")).toHaveLength(1);
    expect(wrapper.emitted("next")).toHaveLength(1);
    expect(wrapper.emitted("close")).toHaveLength(1);
  });

  it("registers with useOverlayStack and closes on Escape keydown", async () => {
    const wrapper = mount(VictorySlabModal, {
      props: { open: true, level: sampleLevel, evaluation: earnedEvaluation },
      global: { plugins: [pinia], stubs: globalStubs },
    });

    const overlayStack = useOverlayStack();
    expect(overlayStack.isOpen("victory-slab")).toBe(true);

    const handled = overlayStack.handleKeydown(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(handled).toBe(true);
    expect(wrapper.emitted("close")).toHaveLength(1);

    await wrapper.setProps({ open: false });
    expect(overlayStack.isOpen("victory-slab")).toBe(false);
  });

  it("renders par gauge and inline CompletionAwards strip without toast competition", async () => {
    const fromRank = MASTERY_RANKS[0]!;
    const toRank = MASTERY_RANKS[1]!;
    const wrapper = mount(VictorySlabModal, {
      props: {
        open: true,
        level: sampleLevel,
        evaluation: earnedEvaluation,
        commandsUsed: 2,
        stepsUsed: 4,
        awards: {
          newlyUnlockedBadges: ["first_spark"],
          rankPromotion: {
            from: fromRank,
            to: toRank,
          },
          unlockedChestLevelId: 6,
          streakFreezeConsumed: true,
        },
      },
      global: { plugins: [pinia], stubs: globalStubs },
    });

    expect(wrapper.find('[data-testid="victory-par-gauge"]').exists()).toBe(true);
    expect(wrapper.text()).toContain("Blocs : 2 / 4 par");
    expect(wrapper.find('[data-testid="victory-awards-strip"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="victory-freeze-notice"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="victory-rank-promotion"]').text()).toContain(
      `${fromRank.title.fr} → ${toRank.title.fr}`,
    );
    expect(wrapper.find('[data-testid="victory-badge-first_spark"]').exists()).toBe(true);

    const chestBtn = wrapper.find('[data-testid="victory-chest-ready"] button');
    expect(chestBtn.exists()).toBe(true);
    await chestBtn.trigger("click");
    expect(wrapper.emitted("trail")).toHaveLength(1);
  });
});
