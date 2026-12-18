import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import LiveCodeDrawer from "~/components/game/LiveCodeDrawer.vue";
import { useOverlayStack } from "~/composables/useOverlayStack";
import { useGameStore } from "~/stores/game";

const globalStubs = {
  UIcon: true,
  UButton: {
    template: '<button type="button"><slot /></button>',
  },
  Transition: false,
};

describe("liveCodeDrawer", () => {
  let pinia: ReturnType<typeof createPinia>;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    useOverlayStack().closeAll();
  });

  it("does not render drawer when open is false", () => {
    const wrapper = mount(LiveCodeDrawer, {
      props: { open: false },
      global: {
        plugins: [pinia],
        stubs: globalStubs,
      },
    });

    expect(wrapper.find("aside").exists()).toBe(false);
    expect(useOverlayStack().isOpen("live-code-drawer")).toBe(false);
  });

  it("generates line-numbered code and switches between Pseudo, Python, and JS tabs", async () => {
    const store = useGameStore();
    store.loadLevel(1);
    store.program = [
      { id: "b1", type: "COMMAND", command: "MOVE" },
      { id: "b2", type: "COMMAND", command: "LIGHT" },
    ];

    const wrapper = mount(LiveCodeDrawer, {
      props: { open: true },
      global: {
        plugins: [pinia],
        stubs: globalStubs,
      },
    });

    expect(wrapper.text()).toContain("AVANCER()");
    expect(wrapper.text()).toContain("ALLUMER()");
    expect(wrapper.findAll("[data-line-number]")).toHaveLength(2);

    await wrapper.find('[data-lang-tab="python"]').trigger("click");
    expect(wrapper.text()).toContain("move()");
    expect(wrapper.text()).toContain("light()");

    await wrapper.find('[data-lang-tab="javascript"]').trigger("click");
    expect(wrapper.text()).toContain("move()");
    expect(wrapper.text()).toContain("light()");
  });

  it("highlights the active line matching store.activeBlockId", async () => {
    const store = useGameStore();
    store.loadLevel(1);
    store.program = [
      { id: "b1", type: "COMMAND", command: "MOVE" },
      { id: "b2", type: "COMMAND", command: "LIGHT" },
    ];
    store.activeBlockId = "b2";

    const wrapper = mount(LiveCodeDrawer, {
      props: { open: true },
      global: {
        plugins: [pinia],
        stubs: globalStubs,
      },
    });

    await nextTick();

    const line1 = wrapper.find('[data-line-number="1"]');
    const line2 = wrapper.find('[data-line-number="2"]');
    expect(line1.attributes("data-active")).toBe("false");
    expect(line2.attributes("data-active")).toBe("true");
  });

  it("copies generated code to clipboard and shows feedback", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    const store = useGameStore();
    store.loadLevel(1);
    store.program = [{ id: "b1", type: "COMMAND", command: "MOVE" }];

    const wrapper = mount(LiveCodeDrawer, {
      props: { open: true },
      global: {
        plugins: [pinia],
        stubs: globalStubs,
      },
    });

    const copyBtn = wrapper.find('[data-testid="copy-code-btn"]');
    await copyBtn.trigger("click");
    await nextTick();

    expect(writeText).toHaveBeenCalledWith("AVANCER()");
    expect(copyBtn.text()).toContain("Copié !");
  });

  it("registers with useOverlayStack and closes on Escape", async () => {
    const wrapper = mount(LiveCodeDrawer, {
      props: { open: true },
      global: {
        plugins: [pinia],
        stubs: globalStubs,
      },
    });

    const overlayStack = useOverlayStack();
    expect(overlayStack.isOpen("live-code-drawer")).toBe(true);

    const handled = overlayStack.handleKeydown(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(handled).toBe(true);
    expect(wrapper.emitted("close")).toHaveLength(1);

    await wrapper.setProps({ open: false });
    expect(overlayStack.isOpen("live-code-drawer")).toBe(false);
  });
});
