import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it } from "vitest";
import ProgramBlock from "~/components/game/ProgramBlock.vue";

describe("programBlock Recursive Component", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  const commandConfig = {
    MOVE: {
      label: "MOVE",
      icon: "i-ph-arrow-up",
      color: "mint",
      neon: "",
      bgGradient: "",
    },
    LIGHT: {
      label: "LIGHT",
      icon: "i-ph-lightbulb",
      color: "mint",
      neon: "",
      bgGradient: "",
    },
    TURN_L: {
      label: "LEFT",
      icon: "",
      color: "",
      neon: "",
      bgGradient: "",
    },
    TURN_R: {
      label: "RIGHT",
      icon: "",
      color: "",
      neon: "",
      bgGradient: "",
    },
    JUMP: {
      label: "JUMP",
      icon: "",
      color: "",
      neon: "",
      bgGradient: "",
    },
    P1: {
      label: "P1",
      icon: "",
      color: "",
      neon: "",
      bgGradient: "",
    },
  };

  it("should render a command block", () => {
    const block = { id: "1", type: "COMMAND" as const, command: "MOVE" as const };
    const wrapper = mount(ProgramBlock, {
      props: {
        block,
        index: 0,
        commandConfig,
      },
      global: {
        stubs: { UIcon: true, VueDraggable: true },
      },
    });

    expect(wrapper.text()).toContain("MOVE");
  });

  it("should render a loop block with children", () => {
    const block = {
      id: "loop1",
      type: "LOOP" as const,
      iterations: 3,
      children: [{ id: "child1", type: "COMMAND" as const, command: "MOVE" as const }],
    };

    const wrapper = mount(ProgramBlock, {
      props: {
        block,
        index: 0,
        commandConfig,
      },
      global: {
        stubs: {
          UIcon: true,
          VueDraggable: { template: "<div><slot></slot></div>" },
        },
      },
    });

    expect(wrapper.text()).toContain("REPEAT 3x");
    expect(wrapper.text()).toContain("MOVE");
  });

  it("should render an IF_RUNE block with rune glyph and children", () => {
    const block = {
      id: "if1",
      type: "IF_RUNE" as const,
      conditionRune: "diamond" as const,
      children: [{ id: "child2", type: "COMMAND" as const, command: "LIGHT" as const }],
    };

    const wrapper = mount(ProgramBlock, {
      props: {
        block,
        index: 0,
        activeBlockId: "if1",
        commandConfig,
      },
      global: {
        stubs: {
          UIcon: true,
          VueDraggable: { template: "<div><slot></slot></div>" },
        },
      },
    });

    expect(wrapper.text()).toContain("IF diamond");
    expect(wrapper.text()).toContain("◇");
    expect(wrapper.text()).toContain("LIGHT");
    expect(wrapper.classes()).toContain("ring-2");
  });

  it("should not highlight top-level container when activeBlockId targets a nested child", () => {
    const block = {
      id: "if1",
      type: "IF_RUNE" as const,
      conditionRune: "diamond" as const,
      children: [{ id: "child2", type: "COMMAND" as const, command: "LIGHT" as const }],
    };

    const wrapper = mount(ProgramBlock, {
      props: {
        block,
        index: 0,
        currentCommandIndex: 0,
        activeBlockId: "child2",
        commandConfig,
      },
      global: {
        stubs: {
          UIcon: true,
          VueDraggable: { template: "<div><slot></slot></div>" },
        },
      },
    });

    expect(wrapper.classes()).not.toContain("ring-2");
    const nestedBlocks = wrapper.findAllComponents(ProgramBlock);
    const childWrapper = nestedBlocks.find((w) => w.props("block").id === "child2");
    expect(childWrapper?.classes()).toContain("ring-2");
  });

  it("should render glowing iteration pip dots matching iterations and clamp -/+ to 1..9", async () => {
    const block = {
      id: "loop1",
      type: "LOOP" as const,
      iterations: 3,
      children: [],
    };

    const wrapper = mount(ProgramBlock, {
      props: {
        block,
        index: 0,
        commandConfig,
      },
      global: {
        stubs: {
          UIcon: true,
          VueDraggable: { template: "<div><slot></slot></div>" },
        },
      },
    });

    expect(wrapper.findAll('[data-testid="loop-pip"]')).toHaveLength(3);

    await wrapper.find('[data-testid="loop-inc"]').trigger("click");
    const incEvents = wrapper.emitted("update:block");
    expect(incEvents?.[0]?.[0]).toMatchObject({ id: "loop1", iterations: 4 });

    await wrapper.setProps({
      block: { ...block, iterations: 9 },
    });
    expect(wrapper.findAll('[data-testid="loop-pip"]')).toHaveLength(9);
    expect((wrapper.find('[data-testid="loop-inc"]').element as HTMLButtonElement).disabled).toBe(
      true,
    );

    await wrapper.setProps({
      block: { ...block, iterations: 1 },
    });
    expect(wrapper.findAll('[data-testid="loop-pip"]')).toHaveLength(1);
    expect((wrapper.find('[data-testid="loop-dec"]').element as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it("should render all 4 geometric rune buttons on IF_RUNE and emit update:block on click", async () => {
    const block = {
      id: "if1",
      type: "IF_RUNE" as const,
      conditionRune: "circle" as const,
      children: [],
    };

    const wrapper = mount(ProgramBlock, {
      props: {
        block,
        index: 0,
        commandConfig,
      },
      global: {
        stubs: {
          UIcon: true,
          VueDraggable: { template: "<div><slot></slot></div>" },
        },
      },
    });

    expect(wrapper.text()).toContain("○");
    expect(wrapper.text()).toContain("△");
    expect(wrapper.text()).toContain("◇");
    expect(wrapper.text()).toContain("⬡");

    const hexagonBtn = wrapper.find('[data-testid="rune-select-hexagon"]');
    expect(hexagonBtn.attributes("aria-pressed")).toBe("false");
    await hexagonBtn.trigger("click");

    const updatedEvents = wrapper.emitted("update:block");
    expect(updatedEvents?.[0]?.[0]).toMatchObject({
      id: "if1",
      type: "IF_RUNE",
      conditionRune: "hexagon",
    });
  });

  it("should emit focus-container with block id when clicking a container header", async () => {
    const block = {
      id: "loop-focus",
      type: "LOOP" as const,
      iterations: 2,
      children: [],
    };

    const wrapper = mount(ProgramBlock, {
      props: {
        block,
        index: 0,
        focusedContainerId: "loop-focus",
        commandConfig,
      },
      global: {
        stubs: {
          UIcon: true,
          VueDraggable: { template: "<div><slot></slot></div>" },
        },
      },
    });

    expect(wrapper.attributes("data-focused-container")).toBe("true");
    await wrapper.find('[data-testid="loop-pip"]').trigger("click");
    expect(wrapper.emitted("focus-container")?.[0]).toEqual(["loop-focus"]);
  });
});
