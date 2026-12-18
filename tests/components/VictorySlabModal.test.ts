import type { ScoreEvaluation } from "#shared/engine/scoring";
import type { Level } from "#shared/schemas/level.zod";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it } from "vitest";
import VictorySlabModal from "~/components/game/VictorySlabModal.vue";
import { useOverlayStack } from "~/composables/useOverlayStack";

const sampleLevel: Level = {
  id: 1,
  worldId: "abyssal-sanctum",
  title: { fr: "Éveil Abyssal", en: "Abyssal Awakening" },
  description: { fr: "Allumez la balise.", en: "Light the beacon." },
  gridSize: 3,
  start: { x: 0, y: 0, dir: "E" },
  goals: [{ x: 1, y: 0 }],
  layout: [
    {
      x: 0,
      y: 0,
      type: "ground",
      height: 0,
    },
    {
      x: 1,
      y: 0,
      type: "ground",
      height: 0,
    },
  ],
  maxCommands: 5,
  availableBlocks: ["MOVE", "LIGHT"],
  sealRule: {
    targetSeal: "O(1)",
    maxCommands: 2,
    maxSteps: 4,
    requireBlock: "LIGHT",
    tooltip: {
      fr: "Temps constant : la solution ne dépend pas de la taille.",
      en: "Constant time: solution does not scale with input size.",
    },
  },
};

const earnedEvaluation: ScoreEvaluation = {
  totalScore: 1300,
  breakdown: {
    base: 500,
    blocksBonus: 300,
    stepsBonus: 300,
    timeBonus: 200,
  },
  stars: 3,
  rank: "S",
  earnedSeal: "O(1)",
};

const lockedEvaluation: ScoreEvaluation = {
  totalScore: 910,
  breakdown: {
    base: 500,
    blocksBonus: 180,
    stepsBonus: 150,
    timeBonus: 80,
  },
  stars: 2,
  rank: "B",
};

const globalStubs = {
  UIcon: true,
  UButton: {
    template: '<button type="button"><slot /></button>',
  },
  Transition: false,
};

describe("victorySlabModal", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    useOverlayStack().closeAll();
  });

  it("does not render dialog when open is false", () => {
    const wrapper = mount(VictorySlabModal, {
      props: {
        open: false,
        level: sampleLevel,
        evaluation: earnedEvaluation,
      },
      global: { stubs: globalStubs },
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
      global: { stubs: globalStubs },
    });

    const dialog = wrapper.find('[role="dialog"]');
    expect(dialog.exists()).toBe(true);
    expect(dialog.attributes("aria-modal")).toBe("true");

    const earnedStars = wrapper.findAll('[data-star-earned="true"]');
    expect(earnedStars).toHaveLength(3);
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
      props: {
        open: true,
        level: sampleLevel,
        evaluation: lockedEvaluation,
        hasNextLevel: false,
      },
      global: { stubs: globalStubs },
    });

    expect(wrapper.findAll('[data-star-earned="true"]')).toHaveLength(2);
    expect(wrapper.findAll('[data-star-earned="false"]')).toHaveLength(1);
    expect(wrapper.find('[data-testid="victory-rank"]').text()).toBe("B");
    expect(wrapper.find('[data-testid="victory-seal-badge"]').text()).toBe("O(1)");
    expect(wrapper.text()).toContain("≤ 2 blocs");
    expect(wrapper.text()).toContain("≤ 4 étapes");
    expect(wrapper.text()).toContain("LIGHT");
  });

  it("emits next, replay, inspect-trace, and close events from action buttons", async () => {
    const wrapper = mount(VictorySlabModal, {
      props: {
        open: true,
        level: sampleLevel,
        evaluation: earnedEvaluation,
        hasNextLevel: true,
      },
      global: { stubs: globalStubs },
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
      props: {
        open: true,
        level: sampleLevel,
        evaluation: earnedEvaluation,
      },
      global: { stubs: globalStubs },
    });

    const overlayStack = useOverlayStack();
    expect(overlayStack.isOpen("victory-slab")).toBe(true);

    const handled = overlayStack.handleKeydown(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(handled).toBe(true);
    expect(wrapper.emitted("close")).toHaveLength(1);

    await wrapper.setProps({ open: false });
    expect(overlayStack.isOpen("victory-slab")).toBe(false);
  });
});
