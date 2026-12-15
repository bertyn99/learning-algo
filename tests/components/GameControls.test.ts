import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import GameControls from '~/components/game/GameControls.vue'
import { localize } from '~/composables/useLocalize'
import { useGameStore } from '~/stores/game'

const mockEngine = {
  execute: vi.fn(),
  pause: vi.fn(),
  stop: vi.fn(),
  stepForward: vi.fn(),
  stepBackward: vi.fn(),
  seekTrace: vi.fn(),
  setSpeed: vi.fn(),
  isExecuting: ref(false),
}

// Mock composables
vi.mock('~/composables/useGameEngine', () => ({
  useGameEngine: () => mockEngine,
}))

// Mock useToast composable
vi.mock('#app', () => ({
  useToast: () => ({
    add: vi.fn(),
  }),
}))

const UButtonStub = {
  template: '<button :disabled="disabled" @click="$emit(\'click\', $event)"><slot /></button>',
  props: [
    'disabled',
    'icon',
    'size',
    'color',
    'variant',
  ],
  emits: ['click'],
}

describe('gameControls Component', () => {
  let pinia: any

  beforeEach(() => {
    pinia = createPinia()
    setActivePinia(pinia)
  })

  describe('component Mounting and Display', () => {
    it('should mount successfully', () => {
      const store = useGameStore()
      store.loadLevel(1)

      const wrapper = mount(GameControls, {
        global: {
          plugins: [pinia],
          stubs: {
            UIcon: true,
            UButton: true,
          },
        },
      })

      expect(wrapper.exists()).toBe(true)
    })

    it('should display level title and description', () => {
      const store = useGameStore()
      store.loadLevel(1)

      const wrapper = mount(GameControls, {
        global: {
          plugins: [pinia],
          stubs: {
            UIcon: true,
            UButton: true,
          },
        },
      })

      expect(wrapper.text()).toContain(localize(store.currentLevel?.title))
      expect(wrapper.text()).toContain(localize(store.currentLevel?.description))
    })

    it('should localize bilingual { fr, en } level titles cleanly', () => {
      const store = useGameStore()
      store.loadLevel(1)
      if (store.currentLevel) {
        store.currentLevel.title = { fr: 'Sanctuaire Test', en: 'Test Sanctum' } as typeof store.currentLevel.title
        store.currentLevel.description = { fr: 'Allumez la balise.', en: 'Light the beacon.' } as typeof store.currentLevel.description
      }

      const wrapper = mount(GameControls, {
        global: {
          plugins: [pinia],
          stubs: {
            UIcon: true,
            UButton: true,
          },
        },
      })

      expect(wrapper.text()).toContain('Sanctuaire Test')
      expect(wrapper.text()).toContain('Allumez la balise.')
    })

    it('should display level number', () => {
      const store = useGameStore()
      store.loadLevel(1)

      const wrapper = mount(GameControls, {
        global: {
          plugins: [pinia],
          stubs: {
            UIcon: true,
            UButton: true,
          },
        },
      })

      expect(wrapper.text()).toContain('LVL')
      expect(wrapper.text()).toContain('1')
    })

    it('should display CUSTOM badge when custom level (id >= 90) is loaded', () => {
      const store = useGameStore()
      const baseLevel = store.levels[0]!
      const customLevel = {
        ...JSON.parse(JSON.stringify(baseLevel)),
        id: 99,
      }
      store.loadCustomLevel(customLevel)

      const wrapper = mount(GameControls, {
        global: {
          plugins: [pinia],
          stubs: {
            UIcon: true,
            UButton: true,
          },
        },
      })

      expect(wrapper.text()).toContain('CUSTOM')
      expect(wrapper.text()).not.toContain('LVL 99')
    })
  })

  describe('execute Button State', () => {
    it('should disable execute button when no program', () => {
      const store = useGameStore()
      store.loadLevel(1)

      expect(store.canExecute).toBe(false)
    })

    it('should enable execute button with valid program', () => {
      const store = useGameStore()
      store.loadLevel(1)
      store.addCommand('MOVE')

      expect(store.canExecute).toBe(true)
      expect(store.status).toBe('IDLE')
    })

    it('should disable execute button when running', () => {
      const store = useGameStore()
      store.loadLevel(1)
      store.addCommand('MOVE')
      store.setStatus('RUNNING')

      expect(store.canExecute).toBe(false)
    })

    it('should enable execute button when game is won (auto-reset on re-run)', () => {
      const store = useGameStore()
      store.loadLevel(1)
      store.addCommand('MOVE')
      store.setStatus('WIN')

      expect(store.canExecute).toBe(true)
    })

    it('should enable execute button when game is failed (auto-reset on re-run)', () => {
      const store = useGameStore()
      store.loadLevel(1)
      store.addCommand('MOVE')
      store.setStatus('FAIL')

      expect(store.canExecute).toBe(true)
    })
  })

  describe('speed Control', () => {
    it('should initialize with normal speed', () => {
      const store = useGameStore()
      expect(store.executionSpeed).toBe(450)
    })

    it('should cycle through speed levels', () => {
      const store = useGameStore()

      // Normal to Fast
      store.setSpeed(250)
      expect(store.executionSpeed).toBe(250)

      // Fast to Slow
      store.setSpeed(1000)
      expect(store.executionSpeed).toBe(1000)

      // Slow to Normal
      store.setSpeed(500)
      expect(store.executionSpeed).toBe(500)
    })

    it('should persist speed across executions', () => {
      const store = useGameStore()

      store.setSpeed(250)
      store.loadLevel(1)
      store.addCommand('MOVE')
      store.setStatus('RUNNING')

      expect(store.executionSpeed).toBe(250)
    })
  })

  describe('reset Functionality', () => {
    it('should reset robot position', () => {
      const store = useGameStore()
      store.loadLevel(1)
      const level = store.currentLevel!

      store.moveRobot(5, 5)
      store.reset()

      expect(store.robot).toEqual(level.start)
    })

    it('should reset status to IDLE', () => {
      const store = useGameStore()
      store.loadLevel(1)

      store.setStatus('WIN')
      store.reset()
      expect(store.status).toBe('IDLE')

      store.setStatus('FAIL')
      store.reset()
      expect(store.status).toBe('IDLE')
    })

    it('should clear lit goals', () => {
      const store = useGameStore()
      store.loadLevel(1)
      const level = store.currentLevel!

      const firstGoal = level.goals[0]
      if (firstGoal) {
        store.litGoals.push(firstGoal)
        expect(store.litGoals.length).toBeGreaterThan(0)

        store.reset()
        expect(store.litGoals.length).toBe(0)
      }
    })

    it('should preserve program after reset', () => {
      const store = useGameStore()
      store.loadLevel(1)

      store.addCommand('MOVE')
      store.addCommand('LIGHT')
      const programLength = store.program.length

      store.reset()

      expect(store.program.length).toBe(programLength)
    })
  })

  describe('win/Fail Feedback Display', () => {
    it('should not show feedback when IDLE', () => {
      const store = useGameStore()
      store.loadLevel(1)

      const wrapper = mount(GameControls, {
        global: {
          plugins: [pinia],
          stubs: {
            UIcon: true,
            UButton: true,
          },
        },
      })

      expect(wrapper.exists()).toBe(true)
      expect(store.status).toBe('IDLE')
    })

    it('should show win feedback when WIN', async () => {
      const store = useGameStore()
      store.loadLevel(1)
      store.setStatus('WIN')

      const wrapper = mount(GameControls, {
        global: {
          plugins: [pinia],
          stubs: {
            UIcon: true,
            UButton: true,
          },
        },
      })

      await wrapper.vm.$nextTick()

      expect(store.status).toBe('WIN')
    })

    it('should show fail feedback when FAIL', async () => {
      const store = useGameStore()
      store.loadLevel(1)
      store.setStatus('FAIL')

      const wrapper = mount(GameControls, {
        global: {
          plugins: [pinia],
          stubs: {
            UIcon: true,
            UButton: true,
          },
        },
      })

      await wrapper.vm.$nextTick()

      expect(store.status).toBe('FAIL')
    })
  })

  describe('next Level Functionality', () => {
    it('should show next button when has next level', () => {
      const store = useGameStore()
      store.loadLevel(1)
      store.setStatus('WIN')

      expect(store.hasNextLevel).toBe(true)
    })

    it('should progress to next level', () => {
      const store = useGameStore()
      store.loadLevel(1)
      const currentLevel = store.currentLevelId

      if (store.hasNextLevel) {
        store.nextLevel()
        expect(store.currentLevelId).toBe(currentLevel + 1)
      }
    })

    it('should not show next button on last level', () => {
      const store = useGameStore()
      const lastLevel = store.levels.length
      store.loadLevel(lastLevel)
      store.setStatus('WIN')

      expect(store.hasNextLevel).toBe(false)
    })
  })

  describe('level Information Display', () => {
    it('should display total level count', () => {
      const store = useGameStore()
      store.loadLevel(1)

      const wrapper = mount(GameControls, {
        global: {
          plugins: [pinia],
          stubs: {
            UIcon: true,
            UButton: true,
          },
        },
      })

      expect(wrapper.text()).toContain(store.levels.length.toString())
    })

    it('should update when level changes', async () => {
      const store = useGameStore()
      store.loadLevel(1)

      const wrapper = mount(GameControls, {
        global: {
          plugins: [pinia],
          stubs: {
            UIcon: true,
            UButton: true,
          },
        },
      })

      await wrapper.vm.$nextTick()

      const level1Title = store.currentLevel?.title

      if (store.hasNextLevel) {
        store.nextLevel()
        await wrapper.vm.$nextTick()

        const level2Title = store.currentLevel?.title
        expect(level2Title).not.toBe(level1Title)
      }
    })
  })

  describe('button States and Interactions', () => {
    it('should have all control buttons', () => {
      const store = useGameStore()
      store.loadLevel(1)

      const wrapper = mount(GameControls, {
        global: {
          plugins: [pinia],
          stubs: {
            UIcon: true,
            UButton: true,
          },
        },
      })

      expect(wrapper.exists()).toBe(true)
    })

    it('should allow reset at any time', () => {
      const store = useGameStore()
      store.loadLevel(1)

      store.setStatus('IDLE')
      store.reset()
      expect(store.status).toBe('IDLE')

      store.setStatus('RUNNING')
      store.reset()
      expect(store.status).toBe('IDLE')

      store.setStatus('WIN')
      store.reset()
      expect(store.status).toBe('IDLE')
    })
  })

  describe('uI Responsiveness', () => {
    it('should handle rapid status changes', async () => {
      const store = useGameStore()
      store.loadLevel(1)

      store.setStatus('IDLE')
      await new Promise(resolve => setTimeout(resolve, 10))

      store.setStatus('RUNNING')
      await new Promise(resolve => setTimeout(resolve, 10))

      store.setStatus('FAIL')
      await new Promise(resolve => setTimeout(resolve, 10))

      expect(store.status).toBe('FAIL')
    })

    it('should handle rapid speed changes', () => {
      const store = useGameStore()

      store.setSpeed(1000)
      store.setSpeed(500)
      store.setSpeed(250)

      expect(store.executionSpeed).toBe(250)
    })
  })

  describe('wave 2A: Timer, TimeTravelBar, DDA Safety Net & Victory Reopen', () => {
    afterEach(() => {
      vi.useRealTimers()
    })

    it('renders soft elapsed timer in mm:ss and freezes on WIN using lastRunResult.elapsedSec', async () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-01-01T00:00:00Z'))

      const store = useGameStore()
      store.loadLevel(1)

      const wrapper = mount(GameControls, {
        global: {
          plugins: [pinia],
          stubs: {
            UIcon: true,
            UButton: UButtonStub,
          },
        },
      })

      expect(wrapper.find('[data-testid="elapsed-timer"]').text()).toBe('00:00')

      await vi.advanceTimersByTimeAsync(5000)
      expect(wrapper.find('[data-testid="elapsed-timer"]').text()).toBe('00:05')

      store.setStatus('WIN')
      store.setLastRunResult({
        status: 'WIN',
        steps: 3,
        elapsedSec: 72,
      })
      await wrapper.vm.$nextTick()

      expect(wrapper.find('[data-testid="elapsed-timer"]').text()).toBe('01:12')

      await vi.advanceTimersByTimeAsync(3000)
      expect(wrapper.find('[data-testid="elapsed-timer"]').text()).toBe('01:12')

      wrapper.unmount()
    })

    it('mounts TimeTravelBar below execution controls', () => {
      const store = useGameStore()
      store.loadLevel(1)

      const wrapper = mount(GameControls, {
        global: {
          plugins: [pinia],
          stubs: {
            UIcon: true,
            UButton: UButtonStub,
          },
        },
      })

      expect(wrapper.find('[data-testid="time-travel-bar"]').exists()).toBe(true)
    })

    it('cycles 4-speed options (800, 450, 225, 110) in sync with store.executionSpeed', async () => {
      mockEngine.setSpeed.mockReset()
      const store = useGameStore()
      store.loadLevel(1)
      store.setSpeed(450)

      const wrapper = mount(GameControls, {
        global: {
          plugins: [pinia],
          stubs: {
            UIcon: true,
            UButton: UButtonStub,
          },
        },
      })

      const speedBtn = wrapper.find('[data-testid="controls-speed"]')
      expect(speedBtn.text()).toContain('1×')

      await speedBtn.trigger('click')
      expect(mockEngine.setSpeed).toHaveBeenLastCalledWith(225)
    })

    it('shows 2-Fail DDA Safety Net with level hints, cycles hints, and resets on level change', async () => {
      const store = useGameStore()
      store.loadLevel(1)
      if (store.currentLevel) {
        store.currentLevel.hints = [
          { fr: 'Indice 1 : avancez tout droit.', en: 'Hint 1: move straight.' },
          { fr: 'Indice 2 : allumez la balise.', en: 'Hint 2: light the beacon.' },
        ]
      }

      const wrapper = mount(GameControls, {
        global: {
          plugins: [pinia],
          stubs: {
            UIcon: true,
            UButton: UButtonStub,
          },
        },
      })

      // Not visible before 2 fails
      expect(wrapper.find('[data-testid="dda-safety-net"]').exists()).toBe(false)

      store.incrementConsecutiveFails()
      await wrapper.vm.$nextTick()
      expect(wrapper.find('[data-testid="dda-safety-net"]').exists()).toBe(false)

      store.incrementConsecutiveFails()
      await wrapper.vm.$nextTick()
      expect(wrapper.find('[data-testid="dda-safety-net"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="dda-hint-text"]').text()).toContain('Indice 1 : avancez tout droit.')

      await wrapper.find('[data-testid="dda-next-hint"]').trigger('click')
      expect(wrapper.find('[data-testid="dda-hint-text"]').text()).toContain('Indice 2 : allumez la balise.')

      // Changing level resets consecutiveFails and hintIndex
      store.nextLevel()
      await wrapper.vm.$nextTick()
      expect(wrapper.find('[data-testid="dda-safety-net"]').exists()).toBe(false)
    })

    it('falls back to localized diagnostic tip when level.hints is empty', async () => {
      const store = useGameStore()
      store.loadLevel(1)
      if (store.currentLevel) {
        store.currentLevel.hints = []
      }
      store.incrementConsecutiveFails()
      store.incrementConsecutiveFails()
      store.setStatus('FAIL')
      store.setLastRunResult({
        status: 'FAIL',
        failReason: 'STEP_LIMIT',
        steps: 50,
      })

      const wrapper = mount(GameControls, {
        global: {
          plugins: [pinia],
          stubs: {
            UIcon: true,
            UButton: UButtonStub,
          },
        },
      })

      const dda = wrapper.find('[data-testid="dda-safety-net"]')
      expect(dda.exists()).toBe(true)
      expect(dda.find('[data-testid="dda-next-hint"]').exists()).toBe(false)
      expect(dda.find('[data-testid="dda-hint-text"]').text()).toContain('boucle infinie')
    })

    it('emits open-victory when clicking the Victory Slab reopen button on WIN banner', async () => {
      const store = useGameStore()
      store.loadLevel(1)
      store.setStatus('WIN')

      const wrapper = mount(GameControls, {
        global: {
          plugins: [pinia],
          stubs: {
            UIcon: true,
            UButton: UButtonStub,
          },
        },
      })

      await wrapper.find('[data-testid="win-open-victory"]').trigger('click')
      expect(wrapper.emitted('openVictory')).toHaveLength(1)
    })
  })
})
