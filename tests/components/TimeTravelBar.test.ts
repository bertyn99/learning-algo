import type { TraceFrame } from "~/types/game";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import TimeTravelBar from "~/components/game/TimeTravelBar.vue";
import { useOverlayStack } from "~/composables/useOverlayStack";
import { useGameStore } from "~/stores/game";

const mockEngine = {
  execute: vi.fn(),
  pause: vi.fn(),
  stop: vi.fn(),
  stepForward: vi.fn(),
  stepBackward: vi.fn(),
  seekTrace: vi.fn(),
  setSpeed: vi.fn(),
  isExecuting: ref(false),
};

vi.mock("~/composables/useGameEngine", () => ({
  useGameEngine: () => mockEngine,
}));

const UButtonStub = {
  template: '<button :disabled="disabled" @click="$emit(\'click\', $event)"><slot /></button>',
  props: ["disabled", "icon", "size", "color", "variant"],
  emits: ["click"],
};

function makeFrames(count: number): TraceFrame[] {
  return Array.from({ length: count }, (_, idx) => ({
    step: idx,
    blockId: `b-${idx}`,
    command: "MOVE",
    robot: { x: idx, y: 0, dir: "E" },
    litGoals: [],
    interactiveState: {},
    events: [],
  }));
}

describe("timeTravelBar Component", () => {
  let pinia: ReturnType<typeof createPinia>;
  const mountedWrappers: ReturnType<typeof mount>[] = [];

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    mockEngine.execute.mockReset();
    mockEngine.pause.mockReset();
    mockEngine.stop.mockReset();
    mockEngine.stepForward.mockReset();
    mockEngine.stepBackward.mockReset();
    mockEngine.seekTrace.mockReset();
    mockEngine.setSpeed.mockReset();
    mockEngine.isExecuting.value = false;
  });

  afterEach(() => {
    while (mountedWrappers.length > 0) {
      mountedWrappers.pop()?.unmount();
    }
  });

  function mountBar() {
    const wrapper = mount(TimeTravelBar, {
      global: {
        plugins: [pinia],
        stubs: {
          UIcon: true,
          UButton: UButtonStub,
        },
      },
    });
    mountedWrappers.push(wrapper);
    return wrapper;
  }

  it("renders idle hint and disables scrubber & step back when trace is empty", () => {
    const store = useGameStore();
    store.loadLevel(1);

    const wrapper = mountBar();

    expect(wrapper.find('[data-testid="tt-step-counter"]').text()).toContain("Lancez l'exécution");
    expect((wrapper.find('[data-testid="tt-scrubber"]').element as HTMLInputElement).disabled).toBe(
      true,
    );
    expect(
      (wrapper.find('[data-testid="tt-step-back"]').element as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(
      (wrapper.find('[data-testid="tt-step-forward"]').element as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it("displays step counter and calls engine methods on transport button clicks", async () => {
    const store = useGameStore();
    store.loadLevel(1);
    store.addCommand("MOVE");
    store.setTrace(makeFrames(3), 1);

    const wrapper = mountBar();

    expect(wrapper.find('[data-testid="tt-step-counter"]').text()).toContain("Étape 2 / 3");

    await wrapper.find('[data-testid="tt-step-back"]').trigger("click");
    expect(mockEngine.stepBackward).toHaveBeenCalledTimes(1);

    await wrapper.find('[data-testid="tt-step-forward"]').trigger("click");
    expect(mockEngine.stepForward).toHaveBeenCalledTimes(1);

    await wrapper.find('[data-testid="tt-play-pause"]').trigger("click");
    expect(mockEngine.execute).toHaveBeenCalledTimes(1);

    await wrapper.find('[data-testid="tt-reset"]').trigger("click");
    expect(mockEngine.stop).toHaveBeenCalledTimes(1);
  });

  it("calls pause when executing and play/pause is clicked", async () => {
    const store = useGameStore();
    store.loadLevel(1);
    store.addCommand("MOVE");
    mockEngine.isExecuting.value = true;

    const wrapper = mountBar();

    await wrapper.find('[data-testid="tt-play-pause"]').trigger("click");
    expect(mockEngine.pause).toHaveBeenCalledTimes(1);
    expect(mockEngine.execute).not.toHaveBeenCalled();
  });

  it("disables stepForward at the end of trace", () => {
    const store = useGameStore();
    store.loadLevel(1);
    store.addCommand("MOVE");
    store.setTrace(makeFrames(2), 1);

    const wrapper = mountBar();
    expect(
      (wrapper.find('[data-testid="tt-step-forward"]').element as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it("cycles speed multipliers 1x -> 2x -> 4x -> 0.5x -> 1x", async () => {
    const store = useGameStore();
    store.loadLevel(1);
    store.setSpeed(450);

    const wrapper = mountBar();
    const speedBtn = wrapper.find('[data-testid="tt-speed"]');
    expect(speedBtn.text()).toContain("1×");

    await speedBtn.trigger("click");
    expect(mockEngine.setSpeed).toHaveBeenLastCalledWith(225);

    store.setSpeed(225);
    await wrapper.vm.$nextTick();
    expect(speedBtn.text()).toContain("2×");

    await speedBtn.trigger("click");
    expect(mockEngine.setSpeed).toHaveBeenLastCalledWith(110);

    store.setSpeed(110);
    await wrapper.vm.$nextTick();
    expect(speedBtn.text()).toContain("4×");

    await speedBtn.trigger("click");
    expect(mockEngine.setSpeed).toHaveBeenLastCalledWith(800);
  });

  it("calls seekTrace when scrubber range input changes", async () => {
    const store = useGameStore();
    store.loadLevel(1);
    store.addCommand("MOVE");
    store.setTrace(makeFrames(4), 0);

    const wrapper = mountBar();
    const scrubber = wrapper.find('[data-testid="tt-scrubber"]');
    await scrubber.setValue("2");

    expect(mockEngine.seekTrace).toHaveBeenCalledWith(2);
  });

  it("hides redundant header and speed selector in compact mode", () => {
    const store = useGameStore();
    store.loadLevel(1);
    store.setTrace(makeFrames(2), 0);

    const wrapper = mount(TimeTravelBar, {
      props: { compact: true },
      global: {
        plugins: [pinia],
        stubs: {
          UIcon: true,
          UButton: UButtonStub,
        },
      },
    });

    expect(wrapper.find('[data-testid="tt-speed"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="tt-scrubber"]').exists()).toBe(true);
    wrapper.unmount();
  });

  it("handles keyboard shortcuts on window and ignores input targets", () => {
    const store = useGameStore();
    store.loadLevel(1);
    store.addCommand("MOVE");
    store.setTrace(makeFrames(3), 1);

    const wrapper = mountBar();

    window.dispatchEvent(new KeyboardEvent("keydown", { key: " ", code: "Space" }));
    expect(mockEngine.execute).toHaveBeenCalledTimes(1);

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft" }));
    expect(mockEngine.stepBackward).toHaveBeenCalledTimes(1);

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
    expect(mockEngine.stepForward).toHaveBeenCalledTimes(1);

    // Should ignore when dispatched from an INPUT element
    const input = document.createElement("input");
    document.body.appendChild(input);
    input.dispatchEvent(new KeyboardEvent("keydown", { key: " ", code: "Space", bubbles: true }));
    expect(mockEngine.execute).toHaveBeenCalledTimes(1);
    document.body.removeChild(input);

    // Should ignore when dispatched from a BUTTON element
    const button = document.createElement("button");
    document.body.appendChild(button);
    button.dispatchEvent(new KeyboardEvent("keydown", { key: " ", code: "Space", bubbles: true }));
    expect(mockEngine.execute).toHaveBeenCalledTimes(1);
    document.body.removeChild(button);

    // Should ignore when an overlay modal/drawer is open
    const overlayStack = useOverlayStack();
    overlayStack.push("victory-slab");
    window.dispatchEvent(new KeyboardEvent("keydown", { key: " ", code: "Space" }));
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft" }));
    expect(mockEngine.execute).toHaveBeenCalledTimes(1);
    expect(mockEngine.stepBackward).toHaveBeenCalledTimes(1);
    overlayStack.pop("victory-slab");

    wrapper.unmount();
  });
});
