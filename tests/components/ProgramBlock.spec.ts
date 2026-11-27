import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import ProgramBlock from '~/components/game/ProgramBlock.vue'

describe('programBlock Recursive Component', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  const commandConfig = {
    MOVE: {
      label: 'MOVE',
      icon: 'i-ph-arrow-up',
      color: 'mint',
      neon: '',
      bgGradient: '',
    },
    LIGHT: {
      label: 'LIGHT',
      icon: 'i-ph-lightbulb',
      color: 'mint',
      neon: '',
      bgGradient: '',
    },
    TURN_L: {
      label: 'LEFT',
      icon: '',
      color: '',
      neon: '',
      bgGradient: '',
    },
    TURN_R: {
      label: 'RIGHT',
      icon: '',
      color: '',
      neon: '',
      bgGradient: '',
    },
    JUMP: {
      label: 'JUMP',
      icon: '',
      color: '',
      neon: '',
      bgGradient: '',
    },
    P1: {
      label: 'P1',
      icon: '',
      color: '',
      neon: '',
      bgGradient: '',
    },
  }

  it('should render a command block', () => {
    const block = { id: '1', type: 'COMMAND' as const, command: 'MOVE' as const }
    const wrapper = mount(ProgramBlock, {
      props: {
        block,
        index: 0,
        commandConfig,
      },
      global: {
        stubs: { UIcon: true, VueDraggable: true },
      },
    })

    expect(wrapper.text()).toContain('MOVE')
  })

  it('should render a loop block with children', () => {
    const block = {
      id: 'loop1',
      type: 'LOOP' as const,
      iterations: 3,
      children: [
        { id: 'child1', type: 'COMMAND' as const, command: 'MOVE' as const },
      ],
    }

    const wrapper = mount(ProgramBlock, {
      props: {
        block,
        index: 0,
        commandConfig,
      },
      global: {
        stubs: {
          UIcon: true,
          VueDraggable: { template: '<div><slot></slot></div>' },
        },
      },
    })

    expect(wrapper.text()).toContain('REPEAT 3x')
    expect(wrapper.text()).toContain('MOVE')
  })

  it('should render an IF_RUNE block with rune glyph and children', () => {
    const block = {
      id: 'if1',
      type: 'IF_RUNE' as const,
      conditionRune: 'diamond' as const,
      children: [
        { id: 'child2', type: 'COMMAND' as const, command: 'LIGHT' as const },
      ],
    }

    const wrapper = mount(ProgramBlock, {
      props: {
        block,
        index: 0,
        activeBlockId: 'if1',
        commandConfig,
      },
      global: {
        stubs: {
          UIcon: true,
          VueDraggable: { template: '<div><slot></slot></div>' },
        },
      },
    })

    expect(wrapper.text()).toContain('IF diamond')
    expect(wrapper.text()).toContain('◇')
    expect(wrapper.text()).toContain('LIGHT')
    expect(wrapper.classes()).toContain('ring-2')
  })

  it('should not highlight top-level container when activeBlockId targets a nested child', () => {
    const block = {
      id: 'if1',
      type: 'IF_RUNE' as const,
      conditionRune: 'diamond' as const,
      children: [
        { id: 'child2', type: 'COMMAND' as const, command: 'LIGHT' as const },
      ],
    }

    const wrapper = mount(ProgramBlock, {
      props: {
        block,
        index: 0,
        currentCommandIndex: 0,
        activeBlockId: 'child2',
        commandConfig,
      },
      global: {
        stubs: {
          UIcon: true,
          VueDraggable: { template: '<div><slot></slot></div>' },
        },
      },
    })

    expect(wrapper.classes()).not.toContain('ring-2')
    const nestedBlocks = wrapper.findAllComponents(ProgramBlock)
    const childWrapper = nestedBlocks.find(w => w.props('block').id === 'child2')
    expect(childWrapper?.classes()).toContain('ring-2')
  })
})
