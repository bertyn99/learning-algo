import type { ProgramBlock as ProgramBlockType } from "#shared/schemas/level.zod";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it } from "vitest";
import { defineComponent, h } from "vue";
import ProgramBlock from "~/components/game/ProgramBlock.vue";

const DraggableStub = defineComponent({
  setup(_, { slots }) {
    return () => h("div", slots.default?.());
  },
});

describe("programBlock Recursive Component", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  const commandConfig = {
    MOVE: { label: "MOVE", icon: "i-ph-arrow-up", color: "mint", neon: "", bgGradient: "" },
    LIGHT: { label: "LIGHT", icon: "i-ph-lightbulb", color: "mint", neon: "", bgGradient: "" },
    TURN_L: { label: "LEFT", icon: "", color: "", neon: "", bgGradient: "" },
    TURN_R: { label: "RIGHT", icon: "", color: "", neon: "", bgGradient: "" },
    JUMP: { label: "JUMP", icon: "", color: "", neon: "", bgGradient: "" },
  };

  it("should render a command block", () => {
    const block: ProgramBlockType = { id: "1", type: "COMMAND", command: "MOVE" };
    const wrapper = mount(ProgramBlock, {
      props: { block, index: 0, commandConfig },
      global: { stubs: { UIcon: true, VueDraggable: true } },
    });

    expect(wrapper.find('[title="MOVE"]').exists()).toBe(true);
  });

  it("should render a loop block with children", () => {
    const block: ProgramBlockType = {
      id: "loop1",
      type: "LOOP",
      count: { kind: "literal", value: 3 },
      children: [{ id: "child1", type: "COMMAND", command: "MOVE" }],
    };

    const wrapper = mount(ProgramBlock, {
      props: { block, index: 0, commandConfig },
      global: {
        stubs: { UIcon: true, VueDraggable: DraggableStub },
      },
    });

    expect(wrapper.text()).toContain("REPEAT 3x");
    // Command blocks are compact (icon + medallion): the label lives in the title attribute
    expect(wrapper.find('[title="MOVE"]').exists()).toBe(true);
  });

  it("should render an IF_ELSE rune block with rune glyph and children", () => {
    const block: ProgramBlockType = {
      id: "if1",
      type: "IF_ELSE",
      condition: { kind: "on_rune", rune: "diamond" },
      children: [{ id: "child2", type: "COMMAND", command: "LIGHT" }],
    };

    const wrapper = mount(ProgramBlock, {
      props: { block, index: 0, activeBlockId: "if1", commandConfig },
      global: {
        stubs: { UIcon: true, VueDraggable: DraggableStub },
      },
    });

    expect(wrapper.text()).toContain("IF diamond");
    expect(wrapper.text()).toContain("◇");
    expect(wrapper.find('[title="LIGHT"]').exists()).toBe(true);
    expect(wrapper.classes()).toContain("ring-2");
  });

  it("should not highlight top-level container when activeBlockId targets a nested child", () => {
    const block: ProgramBlockType = {
      id: "if1",
      type: "IF_ELSE",
      condition: { kind: "on_rune", rune: "diamond" },
      children: [{ id: "child2", type: "COMMAND", command: "LIGHT" }],
    };

    const wrapper = mount(ProgramBlock, {
      props: { block, index: 0, currentCommandIndex: 0, activeBlockId: "child2", commandConfig },
      global: {
        stubs: { UIcon: true, VueDraggable: DraggableStub },
      },
    });

    expect(wrapper.classes()).not.toContain("ring-2");
    const nestedBlocks = wrapper.findAllComponents(ProgramBlock);
    const childWrapper = nestedBlocks.find((w) => w.props("block").id === "child2");
    expect(childWrapper?.classes()).toContain("ring-2");
  });

  it("should render glowing iteration pip dots matching count and clamp -/+ to 1..9", async () => {
    const block: ProgramBlockType = {
      id: "loop1",
      type: "LOOP",
      count: { kind: "literal", value: 3 },
      children: [],
    };

    const wrapper = mount(ProgramBlock, {
      props: { block, index: 0, commandConfig },
      global: {
        stubs: { UIcon: true, VueDraggable: DraggableStub },
      },
    });

    expect(wrapper.findAll('[data-testid="loop-pip"]')).toHaveLength(3);

    await wrapper.find('[data-testid="loop-inc"]').trigger("click");
    const incEvents = wrapper.emitted("update:block");
    expect(incEvents?.[0]?.[0]).toMatchObject({
      id: "loop1",
      count: { kind: "literal", value: 4 },
    });

    await wrapper.setProps({ block: { ...block, count: { kind: "literal", value: 9 } } });
    expect(wrapper.findAll('[data-testid="loop-pip"]')).toHaveLength(9);
    expect((wrapper.find('[data-testid="loop-inc"]').element as HTMLButtonElement).disabled).toBe(
      true,
    );

    await wrapper.setProps({ block: { ...block, count: { kind: "literal", value: 1 } } });
    expect(wrapper.findAll('[data-testid="loop-pip"]')).toHaveLength(1);
    expect((wrapper.find('[data-testid="loop-dec"]').element as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it("should render all 4 geometric rune buttons on IF_ELSE and emit update:block on click", async () => {
    const block: ProgramBlockType = {
      id: "if1",
      type: "IF_ELSE",
      condition: { kind: "on_rune", rune: "circle" },
      children: [],
    };

    const wrapper = mount(ProgramBlock, {
      props: { block, index: 0, commandConfig },
      global: {
        stubs: { UIcon: true, VueDraggable: DraggableStub },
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
      type: "IF_ELSE",
      condition: { kind: "on_rune", rune: "hexagon" },
    });
  });

  it("should emit focus-container with block id when clicking a container header", async () => {
    const block: ProgramBlockType = {
      id: "loop-focus",
      type: "LOOP",
      count: { kind: "literal", value: 2 },
      children: [],
    };

    const wrapper = mount(ProgramBlock, {
      props: { block, index: 0, focusedContainerId: "loop-focus", commandConfig },
      global: {
        stubs: { UIcon: true, VueDraggable: DraggableStub },
      },
    });

    expect(wrapper.attributes("data-focused-container")).toBe("true");
    await wrapper.find('[data-testid="loop-pip"]').trigger("click");
    expect(wrapper.emitted("focus-container")?.[0]).toEqual(["loop-focus"]);
  });
});
