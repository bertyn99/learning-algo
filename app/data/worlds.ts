import type { WorldId, WorldTheme } from '~/types/game'
import { LEGACY_WORLD_ID_MAP } from '#shared/schemas/world.zod'

/**
 * Catalogue des quatre mondes antiques et de leurs palettes bioluminescentes.
 */
export const WORLDS: Record<WorldId, WorldTheme> = {
  'abyssal-sanctum': {
    id: 'abyssal-sanctum',
    name: 'Sanctuaire Abyssal',
    subtitle: 'Monde 01 // Abyssal Sanctum',
    description: 'Monolithes d\'ardoise abyssale et veines bioluminescentes menthe.',
    backgroundImage: '',
    accentColor: '#8CE5C6',
    secondaryColor: '#C084FC',
    gridLineColor: 'rgba(140, 229, 198, 0.16)',
    viewportGlow: 'rgba(140, 229, 198, 0.2)',
    tilePalette: {
      topFrom: '#3E4C6E',
      topTo: '#252E4C',
      topBorder: 'rgba(140, 229, 198, 0.35)',
      leftFace: '#252E4C',
      rightFace: '#0E111B',
      goalFrom: '#4A2B5E',
      goalTo: '#7C3AED',
      litFrom: '#1C5D55',
      litTo: '#8CE5C6',
    },
  },
  'ember-forge': {
    id: 'ember-forge',
    name: 'Forge de Braise',
    subtitle: 'Monde 02 // Ember Forge Ruins',
    description: 'Terrasses de basalte volcanique et conduits d\'ambre solaire.',
    backgroundImage: '',
    accentColor: '#F59E0B',
    secondaryColor: '#FDE047',
    gridLineColor: 'rgba(245, 158, 11, 0.16)',
    viewportGlow: 'rgba(245, 158, 11, 0.2)',
    tilePalette: {
      topFrom: '#6E4B3A',
      topTo: '#38251E',
      topBorder: 'rgba(245, 158, 11, 0.36)',
      leftFace: '#38251E',
      rightFace: '#161110',
      goalFrom: '#78350F',
      goalTo: '#B45309',
      litFrom: '#B45309',
      litTo: '#FDE047',
    },
  },
  'astral-observatory': {
    id: 'astral-observatory',
    name: 'Observatoire Astral',
    subtitle: 'Monde 03 // Astral Observatory Ruins',
    description: 'Monolithes d\'obsidienne prune, prismes sensoriels et anneaux astraux.',
    backgroundImage: '',
    accentColor: '#C084FC',
    secondaryColor: '#38BDF8',
    gridLineColor: 'rgba(192, 132, 252, 0.18)',
    viewportGlow: 'rgba(192, 132, 252, 0.22)',
    tilePalette: {
      topFrom: '#4C3B73',
      topTo: '#2B2046',
      topBorder: 'rgba(192, 132, 252, 0.38)',
      leftFace: '#2B2046',
      rightFace: '#110D1C',
      goalFrom: '#4C1D95',
      goalTo: '#7E22CE',
      litFrom: '#0369A1',
      litTo: '#38BDF8',
    },
  },
  'sunken-jade': {
    id: 'sunken-jade',
    name: 'Jade Englouti',
    subtitle: 'Monde 04 // Sunken Jade Temple',
    description: 'Basalte mousseux, dalles fragiles et flambeaux de jade éternels.',
    backgroundImage: '',
    accentColor: '#34D399',
    secondaryColor: '#E9C46A',
    gridLineColor: 'rgba(52, 211, 153, 0.16)',
    viewportGlow: 'rgba(52, 211, 153, 0.2)',
    tilePalette: {
      topFrom: '#2F5C4E',
      topTo: '#19342C',
      topBorder: 'rgba(52, 211, 153, 0.35)',
      leftFace: '#19342C',
      rightFace: '#0B1613',
      goalFrom: '#71551E',
      goalTo: '#B68D34',
      litFrom: '#065F46',
      litTo: '#34D399',
    },
  },
}

export const WORLD_LIST: WorldTheme[] = Object.values(WORLDS)

/**
 * Resolves a world theme by canonical `WorldId` or legacy world identifier,
 * defaulting to `'abyssal-sanctum'`.
 */
export function getWorldTheme(worldId?: string): WorldTheme {
  if (!worldId) {
    return WORLDS['abyssal-sanctum']
  }

  if (worldId in WORLDS) {
    return WORLDS[worldId as WorldId]
  }

  if (worldId in LEGACY_WORLD_ID_MAP) {
    const mapped = LEGACY_WORLD_ID_MAP[worldId as keyof typeof LEGACY_WORLD_ID_MAP]
    return WORLDS[mapped]
  }

  return WORLDS['abyssal-sanctum']
}
