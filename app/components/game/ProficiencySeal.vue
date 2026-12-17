<script setup lang="ts">
import type { BigOSeal } from '#shared/schemas/level.zod'
import { computed, useId } from 'vue'

const props = withDefaults(defineProps<{
  seal: BigOSeal
  locked?: boolean
  size?: 'sm' | 'md' | 'lg'
}>(), {
  locked: false,
  size: 'md',
})

const sealGlowId = `proficiency-seal-glow-${useId()}`

const sizeClass = computed(() => {
  switch (props.size) {
    case 'sm': return 'w-6 h-6'
    case 'lg': return 'w-12 h-12'
    case 'md':
    default: return 'w-9 h-9'
  }
})

const accentGlowColor = computed(() => {
  switch (props.seal) {
    case 'O(1)': return '#8CE5C6'
    case 'O(log n)': return '#38BDF8'
    case 'O(n)': return '#F59E0B'
    case 'O(n^2)': return '#F87171'
    default: return '#8CE5C6'
  }
})
</script>

<template>
  <svg
    viewBox="0 0 40 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    class="proficiency-seal shrink-0 select-none drop-shadow-[0_3px_5px_rgba(7,9,15,0.92)]"
    :class="[sizeClass, locked ? 'opacity-50 grayscale-[0.65]' : '']"
  >
    <defs>
      <radialGradient
        :id="sealGlowId"
        cx="50%"
        cy="46%"
        r="54%"
      >
        <stop
          offset="0%"
          :stop-color="accentGlowColor"
          stop-opacity="0.95"
        />
        <stop
          offset="58%"
          :stop-color="accentGlowColor"
          stop-opacity="0.32"
        />
        <stop
          offset="100%"
          :stop-color="accentGlowColor"
          stop-opacity="0"
        />
      </radialGradient>
    </defs>

    <!-- 3D Carved Slate Coin Base -->
    <ellipse
      cx="20"
      cy="22.4"
      rx="16.4"
      ry="15.4"
      fill="#101422"
      stroke="#090C14"
      stroke-width="1.8"
    />
    <path
      d="M8.5 27.6 L8.9 31.4 M30.8 27.8 L30.3 31.5 M18.4 33.8 L18.5 37.5"
      stroke="#090C14"
      stroke-width="1.2"
      stroke-linecap="round"
      opacity="0.85"
    />
    <circle
      cx="20"
      cy="18.2"
      r="16.0"
      fill="#252E4C"
      stroke="#090C14"
      stroke-width="1.8"
    />
    <path
      d="M7.4 25.0 A14.2 14.2 0 0 1 29.8 7.0"
      stroke="#47587E"
      stroke-width="1.5"
      stroke-linecap="round"
      opacity="0.9"
    />
    <path
      d="M9.4 7.8 L11.4 9.9 M30.6 26.8 L28.4 24.8 M6.1 19.8 L8.3 19.3"
      stroke="#090C14"
      stroke-width="1.2"
      stroke-linecap="round"
      opacity="0.8"
    />

    <!-- Recessed Inner Slate Dish -->
    <circle
      cx="20"
      cy="18.2"
      r="12.6"
      fill="#121726"
      stroke="#090C14"
      stroke-width="1.5"
    />
    <circle
      cx="20"
      cy="18.2"
      r="11.6"
      :fill="`url(#${sealGlowId})`"
      :opacity="locked ? 0.14 : 0.42"
    />

    <!-- O(1): Single Star Seal (Mint star + carved radiating wedges) -->
    <template v-if="seal === 'O(1)'">
      <g
        stroke="#3E4C6E"
        stroke-width="1"
        opacity="0.65"
      >
        <line
          x1="20"
          y1="6.4"
          x2="20"
          y2="11.0"
        />
        <line
          x1="31.2"
          y1="14.6"
          x2="26.8"
          y2="16.0"
        />
        <line
          x1="26.8"
          y1="27.6"
          x2="24.2"
          y2="23.8"
        />
        <line
          x1="13.2"
          y1="27.6"
          x2="15.8"
          y2="23.8"
        />
        <line
          x1="8.8"
          y1="14.6"
          x2="13.2"
          y2="16.0"
        />
      </g>
      <polygon
        points="20,9.4 22.4,14.8 28.2,15.3 23.8,19.1 25.1,24.8 20,21.7 14.9,24.8 16.2,19.1 11.8,15.3 17.6,14.8"
        fill="#5FD4AE"
        stroke="#090C14"
        stroke-width="1.2"
        stroke-linejoin="round"
      />
      <polygon
        points="20,11.2 21.8,15.4 26.2,15.8 22.9,18.7 23.9,23.1 20,20.7 16.1,23.1 17.1,18.7 13.8,15.8 18.2,15.4"
        fill="#8CE5C6"
      />
      <polygon
        points="20,13.0 21.1,15.9 24.1,16.2 21.8,18.2 22.5,21.2 20,19.6 17.5,21.2 18.2,18.2 15.9,16.2 18.9,15.9"
        fill="#D1FAE5"
      />
    </template>

    <!-- O(log n): Halving Crescent Seal -->
    <template v-else-if="seal === 'O(log n)'">
      <!-- Left glowing crescent -->
      <path
        d="M20.6 9.8 A8.4 8.4 0 1 0 20.6 26.6 A5.6 5.6 0 1 1 20.6 9.8 Z"
        fill="#38BDF8"
        stroke="#090C14"
        stroke-width="1.2"
        stroke-linejoin="round"
      />
      <path
        d="M19.0 11.5 A6.8 6.8 0 1 0 19.0 24.9 A5.5 5.5 0 0 1 19.0 11.5 Z"
        fill="#BAE6FD"
        opacity="0.85"
      />
      <!-- Right halved arc -->
      <path
        d="M22.8 10.6 A8.2 8.2 0 0 1 22.8 25.8 L22.8 22.2 A4.6 4.6 0 0 0 22.8 14.2 Z"
        fill="#0EA5E9"
        stroke="#090C14"
        stroke-width="1.2"
        stroke-linejoin="round"
      />
      <path
        d="M23.5 12.1 A6.4 6.4 0 0 1 23.5 24.3"
        stroke="#E0F2FE"
        stroke-width="1.1"
        stroke-linecap="round"
      />
    </template>

    <!-- O(n): Linear Conduit Seal -->
    <template v-else-if="seal === 'O(n)'">
      <!-- Outer ring -->
      <circle
        cx="20"
        cy="18.2"
        r="8.8"
        stroke="#F59E0B"
        stroke-width="1.8"
      />
      <circle
        cx="20"
        cy="18.2"
        r="8.8"
        stroke="#FDE047"
        stroke-width="0.7"
        opacity="0.75"
      />
      <!-- Diagonal ribbed linear conduit -->
      <path
        d="M12.6 22.5 L27.4 13.9"
        stroke="#090C14"
        stroke-width="5.2"
        stroke-linecap="round"
      />
      <path
        d="M12.6 22.5 L27.4 13.9"
        stroke="#F59E0B"
        stroke-width="3.2"
        stroke-linecap="round"
      />
      <!-- Coiled conduit ribs -->
      <g
        stroke="#FEF08A"
        stroke-width="1.15"
        stroke-linecap="round"
      >
        <line
          x1="15.8"
          y1="18.5"
          x2="17.4"
          y2="21.3"
        />
        <line
          x1="18.5"
          y1="17.0"
          x2="20.1"
          y2="19.8"
        />
        <line
          x1="21.2"
          y1="15.4"
          x2="22.8"
          y2="18.2"
        />
      </g>
    </template>

    <!-- O(n^2): Crossed Labyrinth Seal -->
    <template v-else>
      <g
        stroke="#F87171"
        stroke-width="1.7"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M12.5 14.5 L16.2 18.2 L12.5 21.9" />
        <path d="M27.5 14.5 L23.8 18.2 L27.5 21.9" />
        <path d="M16.3 10.7 L20.0 14.4 L23.7 10.7" />
        <path d="M16.3 25.7 L20.0 22.0 L23.7 25.7" />
      </g>
      <g
        stroke="#FECACA"
        stroke-width="1.1"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M16.5 14.7 L23.5 21.7" />
        <path d="M23.5 14.7 L16.5 21.7" />
        <circle
          cx="20"
          cy="18.2"
          r="1.3"
          fill="#FEE2E2"
          stroke="none"
        />
      </g>
    </template>
  </svg>
</template>
