<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  family: 'sequence' | 'loop' | 'condition' | 'procedure'
  iterations?: number
  size?: 'sm' | 'md'
}>(), {
  iterations: 2,
  size: 'md',
})

const sizeClass = computed(() =>
  props.size === 'sm'
    ? 'w-5 h-5'
    : 'w-7 h-7',
)

const clampedIterations = computed(() =>
  Math.max(1, Math.min(9, Math.round(props.iterations))),
)
</script>

<template>
  <svg
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    class="shrink-0 select-none drop-shadow-[0_1px_2px_rgba(11,14,23,0.85)]"
    :class="sizeClass"
  >
    <!-- Sequence Rune: Seafoam-mint forward chevron inside a stone diamond medallion -->
    <template v-if="family === 'sequence'">
      <polygon
        points="16,2 30,16 16,30 2,16"
        fill="#15242B"
        stroke="#0B0E17"
        stroke-width="2.2"
        stroke-linejoin="round"
      />
      <polygon
        points="16,4.5 27.5,16 16,27.5 4.5,16"
        fill="none"
        stroke="#8CE5C6"
        stroke-opacity="0.45"
        stroke-width="1.2"
        stroke-linejoin="round"
      />
      <path
        d="M12.5 10.5L19.5 16L12.5 21.5"
        stroke="#8CE5C6"
        stroke-width="2.8"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </template>

    <!-- Loop Rune: Molten-amber Ouroboros ring with central iteration number -->
    <template v-else-if="family === 'loop'">
      <circle
        cx="16"
        cy="16"
        r="13.5"
        fill="#241911"
        stroke="#0B0E17"
        stroke-width="2.2"
      />
      <path
        d="M16 5.5A10.5 10.5 0 1 1 7.8 22.6"
        stroke="#F59E0B"
        stroke-width="2.6"
        stroke-linecap="round"
      />
      <polygon
        points="16,2.8 19.6,6.4 15.6,8.2"
        fill="#FBBF24"
        stroke="#0B0E17"
        stroke-width="1"
        stroke-linejoin="round"
      />
      <text
        x="16"
        y="20.2"
        text-anchor="middle"
        fill="#FDE68A"
        font-family="JetBrains Mono, monospace"
        font-size="11.5"
        font-weight="800"
      >
        {{ clampedIterations }}
      </text>
    </template>

    <!-- Condition Rune: Arcane-violet forked diamond split glyph -->
    <template v-else-if="family === 'condition'">
      <polygon
        points="16,2 30,16 16,30 2,16"
        fill="#22193B"
        stroke="#0B0E17"
        stroke-width="2.2"
        stroke-linejoin="round"
      />
      <polygon
        points="16,4.5 27.5,16 16,27.5 4.5,16"
        fill="none"
        stroke="#C084FC"
        stroke-opacity="0.45"
        stroke-width="1.2"
        stroke-linejoin="round"
      />
      <path
        d="M16 22.5V15.5M16 15.5L11 10.5M16 15.5L21 10.5"
        stroke="#C084FC"
        stroke-width="2.4"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <circle cx="11" cy="10.5" r="1.6" fill="#E9D5FF" />
      <circle cx="21" cy="10.5" r="1.6" fill="#E9D5FF" />
    </template>

    <!-- Procedure Rune: Jade-emerald nested diamond-within-diamond sigil -->
    <template v-else>
      <polygon
        points="16,2 30,16 16,30 2,16"
        fill="#112821"
        stroke="#0B0E17"
        stroke-width="2.2"
        stroke-linejoin="round"
      />
      <polygon
        points="16,5.5 26.5,16 16,26.5 5.5,16"
        fill="none"
        stroke="#34D399"
        stroke-width="1.8"
        stroke-linejoin="round"
      />
      <polygon
        points="16,10.5 21.5,16 16,21.5 10.5,16"
        fill="#34D399"
        fill-opacity="0.28"
        stroke="#6EE7B7"
        stroke-width="1.8"
        stroke-linejoin="round"
      />
    </template>
  </svg>
</template>
