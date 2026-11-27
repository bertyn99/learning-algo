import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import GameEditor from '~/components/game/GameEditor.vue'
import { useGameStore } from '~/stores/game'

// Helper to create properly configured component wrapper
function createWrapper() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const store = useGameStore()
  store.loadLevel(1)

  const wrapper = mount(GameEditor, {
    global: {
      plugins: [pinia],
      stubs: {
        VueDraggable: { template: '<div><slot></slot></div>' },
        UIcon: true,
        ProgramBlockComponent: true,
      },
      mocks: {
        useToast: () => ({
          add: vi.fn(),
        }),
      },
    },
  })

  return { wrapper, store }
}

describe('gameEditor Component', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  describe('component Mounting', () => {
    it('should mount successfully', () => {
      const { wrapper } = createWrapper()
      expect(wrapper.exists()).toBe(true)
    })

    it('should show empty state when no commands', () => {
      const { wrapper } = createWrapper()
      expect(wrapper.text()).toContain('Glissez des blocs ici pour programmer le robot')
    })
  })

  describe('program Counter Display', () => {
    it('should display correct program count', () => {
      const { wrapper } = createWrapper()

      // Initial: 0/5
      expect(wrapper.text()).toContain('0')
      expect(wrapper.text()).toContain('5')
    })

    it('should update count when adding commands', async () => {
      const { wrapper, store } = createWrapper()

      store.addCommand('MOVE')
      await wrapper.vm.$nextTick()

      expect(store.programLength).toBe(1)
    })
  })

  describe('add Command Functionality', () => {
    it('should add command when store action called', () => {
      const store = useGameStore()
      store.loadLevel(1)

      expect(store.program.length).toBe(0)
      store.addCommand('MOVE')
      expect(store.program.length).toBe(1)
      expect(store.program[0]?.command).toBe('MOVE')
    })

    it('should support IF_RUNE toolbox block and add IF_RUNE container on click', async () => {
      const { wrapper, store } = createWrapper()
      if (store.currentLevel) {
        store.currentLevel.availableBlocks.push('IF_RUNE' as typeof store.currentLevel.availableBlocks[number])
      }
      await wrapper.vm.$nextTick()

      expect(wrapper.text()).toContain('Si Rune')

      const buttons = wrapper.findAll('button')
      const ifRuneBtn = buttons.find(b => b.text().includes('Si Rune'))
      expect(ifRuneBtn).toBeDefined()

      await ifRuneBtn!.trigger('click')
      expect(store.program.length).toBe(1)
      expect(store.program[0]?.type).toBe('IF_RUNE')
    })
  })

  describe('delete Command Functionality', () => {
    it('should remove command when delete called with id', () => {
      const store = useGameStore()
      store.loadLevel(1)
      store.addCommand('MOVE')
      store.addCommand('LIGHT')

      const idToRemove = store.program[0]?.id
      expect(idToRemove).toBeDefined()
      expect(store.program.length).toBe(2)
      store.removeCommand(idToRemove!)
      expect(store.program.length).toBe(1)
      expect(store.program[0]?.command).toBe('LIGHT')
    })
  })
})
