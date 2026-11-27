import type { Level } from '#shared/schemas/level.zod'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import GameViewport from '~/components/game/GameViewport.vue'

function makeTestLevel(overrides: Partial<Level> = {}): Level {
  return {
    id: 1,
    title: { fr: 'Sanctuaire Test', en: 'Test Sanctum' },
    description: { fr: 'Allumez la balise', en: 'Light the beacon' },
    worldId: 'abyssal-sanctum',
    gridSize: 3,
    layout: [
      {
        x: 0,
        y: 0,
        type: 'ground',
        height: 0,
      },
      {
        x: 1,
        y: 0,
        type: 'ground',
        height: 1,
        sensorRune: 'diamond',
      },
      {
        x: 2,
        y: 0,
        type: 'switch',
        height: 0,
        id: 'sw_1',
        targetId: 'door_1',
        linkRune: 'circle',
      },
      {
        x: 0,
        y: 1,
        type: 'door',
        height: 0,
        id: 'door_1',
        state: false,
        linkRune: 'circle',
      },
      {
        x: 1,
        y: 1,
        type: 'ground',
        height: 0,
      },
      { x: 2, y: 1, type: 'void', height: 0 },
      {
        x: 0,
        y: 2,
        type: 'ground',
        height: 0,
      },
      {
        x: 1,
        y: 2,
        type: 'ground',
        height: 0,
      },
      {
        x: 2,
        y: 2,
        type: 'ground',
        height: 0,
      },
    ],
    start: { x: 0, y: 0, dir: 'E' },
    goals: [
      { x: 2, y: 2 },
    ],
    availableBlocks: [
      'MOVE',
      'TURN_L',
      'TURN_R',
      'JUMP',
      'LIGHT',
      'IF_RUNE',
    ],
    maxCommands: 8,
    ...overrides,
  }
}

describe('gameViewport Component (Decoupled)', () => {
  it('mounts cleanly without Pinia store using StageProps', () => {
    const level = makeTestLevel()
    const wrapper = mount(GameViewport, {
      props: {
        level,
        robot: { x: 0, y: 0, dir: 'E' },
        litGoals: [],
        interactiveState: {},
        activeAction: null,
        stepDurationMs: 300,
      },
      global: {
        stubs: { UIcon: true },
      },
    })

    expect(wrapper.exists()).toBe(true)
    expect(wrapper.findAll('.tile-container').length).toBe(level.layout.length)
    expect(wrapper.find('.robot-container').exists()).toBe(true)
  })

  it('does not render tiles when level is undefined', () => {
    const wrapper = mount(GameViewport, {
      props: {
        level: undefined,
        robot: { x: 0, y: 0, dir: 'N' },
        litGoals: [],
      },
      global: {
        stubs: { UIcon: true },
      },
    })

    expect(wrapper.find('.tile-container').exists()).toBe(false)
  })

  it('computes robot zIndex above its current tile', () => {
    const level = makeTestLevel()
    const wrapper = mount(GameViewport, {
      props: {
        level,
        robot: { x: 1, y: 0, dir: 'E' },
        litGoals: [],
      },
      global: {
        stubs: { UIcon: true },
      },
    })

    const tiles = wrapper.findAll('.tile-container')
    // sorted by y then x: (0,0), (1,0), ...
    const tile10Style = tiles[1]?.attributes('style') || ''
    const robotStyle = wrapper.find('.robot-container').attributes('style') || ''

    // tile (1,0) height 1 -> zIndex 11; robot at (1,0) height 1 -> zIndex 16
    expect(tile10Style).toContain('z-index: 11')
    expect(robotStyle).toContain('z-index: 16')
  })

  it('renders switch as dormant amber when target door is closed and mint when open', async () => {
    const level = makeTestLevel()
    const wrapper = mount(GameViewport, {
      props: {
        level,
        robot: { x: 0, y: 0, dir: 'E' },
        litGoals: [],
        interactiveState: { door_1: false },
      },
      global: {
        stubs: { UIcon: true },
      },
    })

    expect(wrapper.html()).toContain('#F59E0B')

    await wrapper.setProps({
      interactiveState: { door_1: true },
    })
    expect(wrapper.html()).toContain('#8CE5C6')
  })

  it('binds --step-duration CSS variable from stepDurationMs prop', () => {
    const level = makeTestLevel()
    const wrapper = mount(GameViewport, {
      props: {
        level,
        robot: { x: 0, y: 0, dir: 'E' },
        litGoals: [],
        stepDurationMs: 200,
      },
      global: {
        stubs: { UIcon: true },
      },
    })

    expect(wrapper.attributes('style')).toContain('--step-duration: 150ms')
  })
})
