import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import GameEditor from "~/components/game/GameEditor.vue";
import { useGameStore } from "~/stores/game";

// Helper to create properly configured component wrapper
function createWrapper() {
  const pinia = createPinia();
  setActivePinia(pinia);
  const store = useGameStore();
  store.loadLevel(1);

  const wrapper = mount(GameEditor, {
    global: {
      plugins: [pinia],
      stubs: {
        VueDraggable: { template: "<div><slot></slot></div>" },
        UIcon: true,
        ProgramBlockComponent: true,
      },
      mocks: {
        useToast: () => ({
          add: vi.fn(),
        }),
      },
    },
  });

  return { wrapper, store };
}

describe("gameEditor Component", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  describe("component Mounting", () => {
    it("should mount successfully", () => {
      const { wrapper } = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it("should show empty state when no commands", () => {
      const { wrapper } = createWrapper();
      expect(wrapper.text()).toContain("Glissez des blocs ici pour programmer le robot");
    });
  });

  describe("program Counter Display", () => {
    it("should display correct program count", () => {
      const { wrapper, store } = createWrapper();

      expect(wrapper.text()).toContain("0");
      expect(wrapper.text()).toContain(String(store.currentLevel?.maxCommands));
    });

    it("should update count when adding commands", async () => {
      const { wrapper, store } = createWrapper();

      store.addCommand("MOVE");
      await wrapper.vm.$nextTick();

      expect(store.programLength).toBe(1);
    });
  });

  describe("add Command Functionality", () => {
    it("should add command when store action called", () => {
      const store = useGameStore();
      store.loadLevel(1);

      expect(store.program.length).toBe(0);
      store.addCommand("MOVE");
      expect(store.program.length).toBe(1);
      expect(store.program[0]?.command).toBe("MOVE");
    });

    it("should support IF_RUNE toolbox block and add IF_RUNE container on click", async () => {
      const { wrapper, store } = createWrapper();
      if (store.currentLevel) {
        store.currentLevel.availableBlocks.push(
          "IF_RUNE" as (typeof store.currentLevel.availableBlocks)[number],
        );
      }
      await wrapper.vm.$nextTick();

      expect(wrapper.text()).toContain("Si Rune");

      const buttons = wrapper.findAll("button");
      const ifRuneBtn = buttons.find((b) => b.text().includes("Si Rune"));
      expect(ifRuneBtn).toBeDefined();

      await ifRuneBtn!.trigger("click");
      expect(store.program.length).toBe(1);
      expect(store.program[0]?.type).toBe("IF_ELSE");
    });
  });

  describe("delete Command Functionality", () => {
    it("should remove command when delete called with id", () => {
      const store = useGameStore();
      store.loadLevel(1);
      store.addCommand("MOVE");
      store.addCommand("LIGHT");

      const idToRemove = store.program[0]?.id;
      expect(idToRemove).toBeDefined();
      expect(store.program.length).toBe(2);
      store.removeCommand(idToRemove!);
      expect(store.program.length).toBe(1);
      expect(store.program[0]?.command).toBe("LIGHT");
    });
  });

  describe("undo / Redo, PROC 1 & Focused Tap-to-Insert", () => {
    it("should reflect canUndo/canRedo on toolbar buttons and restore program state", async () => {
      const { wrapper, store } = createWrapper();

      const undoBtn = wrapper.find('[data-testid="editor-undo"]');
      const redoBtn = wrapper.find('[data-testid="editor-redo"]');

      expect((undoBtn.element as HTMLButtonElement).disabled).toBe(true);
      expect((redoBtn.element as HTMLButtonElement).disabled).toBe(true);

      const moveBtn = wrapper.findAll("button").find((b) => b.text().includes("Avancer"));
      expect(moveBtn).toBeDefined();
      await moveBtn!.trigger("click");
      await wrapper.vm.$nextTick();

      expect(store.program.length).toBe(1);
      expect(store.canUndo).toBe(true);
      expect((undoBtn.element as HTMLButtonElement).disabled).toBe(false);

      await undoBtn.trigger("click");
      await wrapper.vm.$nextTick();
      expect(store.program.length).toBe(0);
      expect(store.canRedo).toBe(true);
      expect((redoBtn.element as HTMLButtonElement).disabled).toBe(false);

      await redoBtn.trigger("click");
      await wrapper.vm.$nextTick();
      expect(store.program.length).toBe(1);
      expect(store.program[0]?.command).toBe("MOVE");
    });

    it("should show docked PROC 1 slot only when PROC_1 is in availableBlocks (or proc1 non-empty)", async () => {
      const { wrapper, store } = createWrapper();

      expect(wrapper.find('[data-testid="proc1-panel"]').exists()).toBe(false);

      if (store.currentLevel) {
        store.currentLevel.availableBlocks.push("PROC_1");
      }
      await wrapper.vm.$nextTick();

      expect(wrapper.find('[data-testid="proc1-panel"]').exists()).toBe(true);
      expect(wrapper.find('[data-testid="step-budget-pill"]').exists()).toBe(true);
    });

    it("should insert blocks directly into focused PROC 1 or nested LOOP container", async () => {
      const pinia = createPinia();
      setActivePinia(pinia);
      const store = useGameStore();
      store.loadLevel(1);
      if (store.currentLevel) {
        store.currentLevel.maxCommands = 10;
        store.currentLevel.availableBlocks.push("PROC_1", "LOOP");
      }

      const wrapper = mount(GameEditor, {
        global: {
          plugins: [pinia],
          stubs: {
            VueDraggable: { template: "<div><slot></slot></div>" },
            UIcon: true,
          },
        },
      });

      // 1. Focus PROC 1 and tap Avancer -> inserts into store.proc1
      await wrapper.find('[data-testid="proc1-header"]').trigger("click");
      await wrapper.vm.$nextTick();

      const moveBtn = wrapper.findAll("button").find((b) => b.text().includes("Avancer"));
      expect(moveBtn).toBeDefined();
      await moveBtn!.trigger("click");

      expect(store.proc1).toHaveLength(1);
      expect(store.proc1[0]?.command).toBe("MOVE");

      // 2. Focus main, add LOOP, focus that LOOP container, tap Avancer -> inserts inside LOOP children
      await wrapper.find('[data-testid="main-header"]').trigger("click");
      const loopBtn = wrapper.findAll("button").find((b) => b.text().includes("Répéter"));
      expect(loopBtn).toBeDefined();
      await loopBtn!.trigger("click");
      await wrapper.vm.$nextTick();

      expect(store.program).toHaveLength(1);
      expect(store.program[0]?.type).toBe("LOOP");

      // Click the LOOP's pip bar / header to focus that LOOP container
      await wrapper.find('[data-testid="loop-pip"]').trigger("click");
      await wrapper.vm.$nextTick();

      await moveBtn!.trigger("click");
      expect(store.program[0]?.children).toHaveLength(1);
      expect(store.program[0]?.children?.[0]?.command).toBe("MOVE");
    });
  });
});
