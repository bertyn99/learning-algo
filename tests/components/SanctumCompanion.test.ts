import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SanctumCompanion from "~/components/game/SanctumCompanion.vue";
import { useGameStore } from "~/stores/game";

const mockEngine = {
  stop: vi.fn(),
};

vi.mock("~/composables/useGameEngine", () => ({
  useGameEngine: () => mockEngine,
}));

const UButtonStub = {
  emits: ["click"],
  template: '<button :disabled="disabled" @click.stop="$emit(\'click\', $event)"><slot /></button>',
  props: ["disabled", "icon", "size", "color", "variant"],
};

describe("sanctumCompanion Component", () => {
  let pinia: ReturnType<typeof createPinia>;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    vi.clearAllMocks();
  });

  function mountCompanion() {
    return mount(SanctumCompanion, {
      global: {
        plugins: [pinia],
        stubs: {
          UIcon: true,
          UButton: UButtonStub,
        },
      },
    });
  }

  it("starts collapsed when IDLE and toggles objective bubble on avatar click", async () => {
    const store = useGameStore();
    store.loadLevel(1);

    const wrapper = mountCompanion();
    expect(wrapper.find('[data-testid="companion-bubble"]').exists()).toBe(false);

    await wrapper.find('[data-testid="companion-avatar"]').trigger("click");
    expect(wrapper.find('[data-testid="companion-bubble"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="companion-message"]').text().length).toBeGreaterThan(0);

    await wrapper.find('[data-testid="companion-close"]').trigger("click");
    expect(wrapper.find('[data-testid="companion-bubble"]').exists()).toBe(false);
  });

  it("auto-opens on FAIL with matching expression, explanation, retry and debug actions", async () => {
    const store = useGameStore();
    store.loadLevel(1);
    store.setLastRunResult({
      status: "FAIL",
      failReason: "INVALID_JUMP",
      steps: 2,
    });
    store.setStatus("FAIL");

    const wrapper = mountCompanion();
    await wrapper.vm.$nextTick();

    expect(wrapper.find('[data-testid="companion-avatar"]').classes()).toContain("wisp-spark");
    expect(wrapper.find('[data-testid="companion-bubble"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="companion-message"]').text()).toContain("Saut impossible");

    await wrapper.find('[data-testid="companion-debug"]').trigger("click");
    expect(wrapper.emitted("openDebugger")).toHaveLength(1);

    await wrapper.find('[data-testid="companion-retry"]').trigger("click");
    expect(mockEngine.stop).toHaveBeenCalledTimes(1);
    expect(wrapper.emitted("retry")).toHaveLength(1);
  });

  it("switches to 2-Fail DDA advice mode with level hints and cycles hints", async () => {
    const store = useGameStore();
    store.loadLevel(1);
    if (store.currentLevel) {
      store.currentLevel.hints = [
        { fr: "Indice 1 : avancez tout droit.", en: "Hint 1: move straight." },
        { fr: "Indice 2 : allumez la balise.", en: "Hint 2: light the beacon." },
      ];
    }

    const wrapper = mountCompanion();
    expect(wrapper.find('[data-testid="dda-hint-text"]').exists()).toBe(false);

    store.incrementConsecutiveFails();
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="dda-hint-text"]').exists()).toBe(false);

    store.incrementConsecutiveFails();
    store.setStatus("FAIL");
    await wrapper.vm.$nextTick();

    expect(wrapper.find('[data-testid="dda-hint-text"]').text()).toContain(
      "Indice 1 : avancez tout droit.",
    );
    await wrapper.find('[data-testid="dda-next-hint"]').trigger("click");
    expect(wrapper.find('[data-testid="dda-hint-text"]').text()).toContain(
      "Indice 2 : allumez la balise.",
    );

    // Changing level resets consecutiveFails and collapses bubble
    store.nextLevel();
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="companion-bubble"]').exists()).toBe(false);
  });

  it("falls back to localized diagnostic tip when level.hints is empty", async () => {
    const store = useGameStore();
    store.loadLevel(1);
    if (store.currentLevel) {
      store.currentLevel.hints = [];
    }
    store.incrementConsecutiveFails();
    store.incrementConsecutiveFails();
    store.setLastRunResult({
      status: "FAIL",
      failReason: "STEP_LIMIT",
      steps: 50,
    });
    store.setStatus("FAIL");

    const wrapper = mountCompanion();
    await wrapper.vm.$nextTick();

    expect(wrapper.find('[data-testid="companion-avatar"]').classes()).toContain("wisp-swirl");
    expect(wrapper.find('[data-testid="dda-next-hint"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="dda-hint-text"]').text()).toContain("boucle infinie");
  });

  it("celebrates on WIN and emits openVictory when clicking Score / Sceau", async () => {
    const store = useGameStore();
    store.loadLevel(1);
    store.setStatus("WIN");

    const wrapper = mountCompanion();
    await wrapper.vm.$nextTick();

    expect(wrapper.find('[data-testid="companion-avatar"]').classes()).toContain("wisp-celebrate");
    expect(wrapper.find('[data-testid="companion-bubble"]').exists()).toBe(true);

    await wrapper.find('[data-testid="companion-open-victory"]').trigger("click");
    expect(wrapper.emitted("openVictory")).toHaveLength(1);
  });
});
