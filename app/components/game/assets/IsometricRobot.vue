<script setup lang="ts">
import type { RobotMood } from '#shared/ports/stage.port'
import type { Command, Direction } from '#shared/schemas/level.zod'
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  dir: Direction
  activeAction?: Command | null
  robotMood?: RobotMood
  accentColor?: string
}>(), {
  activeAction: null,
  robotMood: 'idle',
  accentColor: '#8CE5C6',
})

// Isometric directional angles on the ground ring:
// N (dx:0, dy:-1) -> top-right (-30deg visually)
// E (dx:1, dy:0)  -> bottom-right (+30deg)
// S (dx:0, dy:1)  -> bottom-left (+150deg)
// W (dx:-1, dy:0) -> top-left (-150deg)
const isFacingFront = computed(() => props.dir === 'E' || props.dir === 'S')
const isMirrored = computed(() => props.dir === 'S' || props.dir === 'W')

const indicatorRotation = computed(() => {
  switch (props.dir) {
    case 'N': return -30
    case 'E': return 30
    case 'S': return 150
    case 'W': return -150
    default: return 30
  }
})

const actionClass = computed(() => {
  if (!props.activeAction)
    return ''
  return `action-${props.activeAction.toLowerCase()}`
})

const moodClass = computed(() => {
  if (!props.robotMood || props.robotMood === 'idle')
    return ''
  return `mood-${props.robotMood}`
})
</script>

<template>
  <div
    class="relative w-16 h-16 -translate-x-1/2 -translate-y-[72%] flex items-center justify-center select-none pointer-events-none"
    :class="[actionClass, moodClass]"
  >
    <!-- Grounded contact shadow & directional ring (always stays planted on the floor) -->
    <div class="robot-ground absolute inset-0 flex items-center justify-center pointer-events-none">
      <div class="robot-shadow absolute bottom-2.5 w-9 h-4 bg-[#06080F]/75 blur-[2px] rounded-full" />

      <svg
        viewBox="0 0 64 32"
        class="absolute bottom-1 w-14 h-7 pointer-events-none overflow-visible"
      >
        <ellipse
          cx="32"
          cy="16"
          rx="18"
          ry="9"
          fill="none"
          :stroke="accentColor"
          stroke-width="1.3"
          stroke-opacity="0.55"
          stroke-dasharray="4 3"
        />
        <!-- Direction pointer on the iso plane -->
        <g :transform="`translate(32, 16) rotate(${indicatorRotation})`">
          <polygon
            points="22,0 14,-4.2 16.5,0 14,4.2"
            :fill="accentColor"
            stroke="#0B0E17"
            stroke-width="0.9"
            stroke-linejoin="round"
          />
        </g>
      </svg>
    </div>

    <!-- Elevated / Animated Sprite Bot container (separate from grounded shadow) -->
    <div class="robot-motion relative w-12 h-14 flex items-center justify-center">
      <!-- Subtle bioluminescent aura -->
      <div
        class="robot-glow-area absolute inset-1 rounded-full blur-lg opacity-25 animate-pulse-slow"
        :style="{ backgroundColor: accentColor }"
      />

      <!-- Sprite Bot SVG (Hand-inked cel-shaded midnight-cobalt + seafoam-mint scarf) -->
      <div
        class="relative robot-body animate-float w-12 h-14 flex items-center justify-center"
        :class="{ '-scale-x-100': isMirrored }"
      >
        <svg viewBox="0 0 64 72" class="w-full h-full overflow-visible">
          <!-- Trailing Scarf Ribbon (behind torso/neck, trailing left/back) -->
          <path
            d="M24 31 C16 33, 10 38, 7 44 C11 45, 16 43, 21 39 C17 44, 13 48, 11 52 C16 51, 22 46, 25 38 Z"
            fill="#5FD4AE"
            stroke="#0B0E17"
            stroke-width="1.8"
            stroke-linejoin="round"
          />
          <path
            d="M23 32 C17 34, 12 38, 9 43 C13 43, 17 40, 22 36 Z"
            fill="#8CE5C6"
          />

          <!-- Hover / Rune Core Base -->
          <ellipse
            cx="32"
            cy="59"
            rx="10"
            ry="3.8"
            fill="#181D2E"
            stroke="#0B0E17"
            stroke-width="1.8"
          />
          <ellipse
            cx="32"
            cy="59.2"
            rx="5.5"
            ry="2"
            :fill="accentColor"
            opacity="0.9"
          />

          <!-- Angular Midnight-Cobalt Chassis / Cloak Torso -->
          <path
            d="M21 34 L43 34 L47 52 L39 57 L25 57 L18 52 Z"
            fill="#252E4C"
            stroke="#0B0E17"
            stroke-width="2"
            stroke-linejoin="round"
          />
          <!-- Cel-shaded left shadow facet on torso -->
          <path
            d="M21 34 L29 34 L28 57 L25 57 L18 52 Z"
            fill="#181D2E"
            opacity="0.7"
          />
          <!-- Cel-shaded right highlight edge -->
          <path
            d="M39 35 L42.5 35 L46 51.5 L39 56"
            fill="none"
            stroke="#3E4C6E"
            stroke-width="1.4"
            stroke-linecap="round"
          />

          <!-- Compact Arms -->
          <path
            d="M16 37 L21 36 L20 49 L15 47 Z"
            fill="#181D2E"
            stroke="#0B0E17"
            stroke-width="1.8"
            stroke-linejoin="round"
          />
          <path
            d="M43 36 L49 38 L48 48 L43 49 Z"
            fill="#3E4C6E"
            stroke="#0B0E17"
            stroke-width="1.8"
            stroke-linejoin="round"
          />

          <!-- Front vs Back Torso Emblem -->
          <template v-if="isFacingFront">
            <!-- Carved Rune Diamond Core -->
            <polygon
              points="33,40 38,45 33,50 28,45"
              fill="#0E111B"
              stroke="#0B0E17"
              stroke-width="1.4"
            />
            <polygon
              points="33,42 36,45 33,48 30,45"
              :fill="accentColor"
            />
          </template>
          <template v-else>
            <!-- Back Rune Conduit Pack -->
            <rect
              x="24"
              y="38"
              width="16"
              height="13"
              rx="2.5"
              fill="#181D2E"
              stroke="#0B0E17"
              stroke-width="1.6"
            />
            <line
              x1="27"
              y1="42"
              x2="37"
              y2="42"
              :stroke="accentColor"
              stroke-width="2"
              stroke-linecap="round"
            />
            <line
              x1="27"
              y1="47"
              x2="37"
              y2="47"
              :stroke="accentColor"
              stroke-width="1.6"
              stroke-linecap="round"
              stroke-opacity="0.55"
            />
          </template>

          <!-- Seafoam-Mint Scarf Collar -->
          <path
            d="M21 31 C26 35, 38 35, 44 31 L43 36 C37 39, 27 39, 21 36 Z"
            fill="#8CE5C6"
            stroke="#0B0E17"
            stroke-width="1.8"
            stroke-linejoin="round"
          />
          <path
            d="M22 34 C27 37, 37 37, 42 34"
            fill="none"
            stroke="#38B891"
            stroke-width="1.2"
            stroke-linecap="round"
          />

          <!-- Pointed Helmet Ears (Hollow Knight / Sprite Bot silhouette) -->
          <polygon
            points="19,16 14,5 25,12"
            fill="#252E4C"
            stroke="#0B0E17"
            stroke-width="2"
            stroke-linejoin="round"
          />
          <polygon
            points="44,16 49,4 38,12"
            fill="#3E4C6E"
            stroke="#0B0E17"
            stroke-width="2"
            stroke-linejoin="round"
          />

          <!-- Angular Midnight-Cobalt Helmet -->
          <path
            d="M18 17 L23 11 L41 11 L46 17 L45 30 L39 33 L25 33 L19 30 Z"
            fill="#252E4C"
            stroke="#0B0E17"
            stroke-width="2"
            stroke-linejoin="round"
          />
          <!-- Helmet Crown Highlight -->
          <path
            d="M24 12.5 L40 12.5 L44 17"
            fill="none"
            stroke="#3E4C6E"
            stroke-width="1.6"
            stroke-linecap="round"
          />
          <!-- Left cel-shadow on helmet -->
          <path
            d="M18 17 L23 11 L26 11 L24 33 L19 30 Z"
            fill="#181D2E"
            opacity="0.6"
          />

          <template v-if="isFacingFront">
            <!-- Recessed Dark Visor -->
            <path
              d="M23 17 L43 17 L42 27 L24 27 Z"
              fill="#0B0E17"
              stroke="#0B0E17"
              stroke-width="1.2"
              stroke-linejoin="round"
            />
            <!-- Expressive Glowing Seafoam-Mint Eyes -->
            <path
              d="M26.5 20.5 L31 20.5 L30.5 24.5 L26.5 24.5 Z"
              :fill="accentColor"
            />
            <path
              d="M35.5 20.5 L40 20.5 L39.5 24.5 L35.5 24.5 Z"
              :fill="accentColor"
            />
          </template>
          <template v-else>
            <!-- Back Helmet Rune Seam -->
            <polygon
              points="32,16 36,21 32,26 28,21"
              fill="#181D2E"
              stroke="#0B0E17"
              stroke-width="1.4"
            />
            <circle cx="32" cy="21" r="2" :fill="accentColor" opacity="0.8" />
          </template>
        </svg>
      </div>

      <!-- Non-mirrored Mood Indicator Badge / Spark -->
      <svg
        v-if="robotMood !== 'idle'"
        viewBox="0 0 64 72"
        class="mood-badge absolute inset-0 w-full h-full overflow-visible pointer-events-none"
      >
        <g v-if="robotMood === 'win'">
          <path
            d="M32 -2 L34.2 3 L39.5 3.5 L35.5 7 L36.8 12.2 L32 9.3 L27.2 12.2 L28.5 7 L24.5 3.5 L29.8 3 Z"
            fill="#FBBF24"
            stroke="#0B0E17"
            stroke-width="1.2"
            stroke-linejoin="round"
          />
        </g>
        <g v-else-if="robotMood === 'bonk'">
          <path
            d="M44 4 L49 1 L47 7 L52 9 L46 11 L47 16 L43 12 L39 14 L41 9 L37 6 L42 6 Z"
            fill="#F87171"
            stroke="#0B0E17"
            stroke-width="1.2"
            stroke-linejoin="round"
          />
        </g>
        <g v-else-if="robotMood === 'dizzy'">
          <ellipse
            cx="32"
            cy="4"
            rx="11"
            ry="3.5"
            fill="none"
            stroke="#A78BFA"
            stroke-width="1.6"
            stroke-dasharray="4 3"
          />
          <circle cx="22" cy="4" r="1.8" fill="#C4B5FD" />
          <circle cx="42" cy="4" r="1.8" fill="#C4B5FD" />
        </g>
        <g v-else-if="robotMood === 'confused'">
          <circle
            cx="32"
            cy="3"
            r="6"
            fill="#181D2E"
            stroke="#FBBF24"
            stroke-width="1.3"
          />
          <text
            x="32"
            y="5.8"
            text-anchor="middle"
            font-size="8.5"
            font-weight="700"
            fill="#FBBF24"
          >?</text>
        </g>
      </svg>
    </div>
  </div>
</template>

<style scoped>
.robot-body {
  transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
}

@keyframes float {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-4px);
  }
}

.animate-float {
  animation: float 2.8s ease-in-out infinite;
}

@keyframes pulse-slow {
  0%,
  100% {
    opacity: 0.2;
    transform: scale(0.95);
  }
  50% {
    opacity: 0.38;
    transform: scale(1.1);
  }
}

.animate-pulse-slow {
  animation: pulse-slow 3.5s ease-in-out infinite;
}

.action-jump .robot-motion {
  animation: robot-jump var(--step-duration, 240ms) cubic-bezier(0.45, 0.05, 0.55, 0.95);
}

.action-jump .robot-shadow {
  animation: robot-shadow-jump var(--step-duration, 240ms) cubic-bezier(0.45, 0.05, 0.55, 0.95);
}

.action-light .robot-glow-area {
  animation: robot-light-flash var(--step-duration, 240ms) ease-out;
}

.action-turn_l .robot-motion,
.action-turn_r .robot-motion {
  animation: robot-turn-bounce var(--step-duration, 240ms) ease-out;
}

@keyframes robot-jump {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-28px);
  }
}

@keyframes robot-shadow-jump {
  0%,
  100% {
    transform: scale(1);
    opacity: 0.8;
  }
  50% {
    transform: scale(0.62);
    opacity: 0.4;
  }
}

@keyframes robot-light-flash {
  0% {
    transform: scale(1);
    opacity: 0.25;
  }
  50% {
    transform: scale(2.2);
    opacity: 0.85;
  }
  100% {
    transform: scale(1);
    opacity: 0.25;
  }
}

@keyframes robot-turn-bounce {
  0% {
    transform: scale(1);
  }
  35% {
    transform: translateY(3px) scale(1.1, 0.9);
  }
  100% {
    transform: scale(1);
  }
}

.mood-win .robot-motion {
  animation: mood-win-bounce 0.75s cubic-bezier(0.34, 1.56, 0.64, 1) infinite;
}

.mood-bonk .robot-motion {
  animation: mood-bonk-shake 0.48s ease-out;
}

.mood-dizzy .robot-motion {
  animation: mood-dizzy-wobble 1.2s ease-in-out infinite;
}

.mood-confused .robot-motion {
  animation: mood-confused-tilt 1.4s ease-in-out infinite;
}

@keyframes mood-win-bounce {
  0%,
  100% {
    transform: translateY(0) scale(1);
  }
  45% {
    transform: translateY(-9px) scale(1.06);
  }
}

@keyframes mood-bonk-shake {
  0%,
  100% {
    transform: translateX(0) rotate(0deg);
  }
  20% {
    transform: translateX(-5px) rotate(-6deg);
  }
  45% {
    transform: translateX(5px) rotate(5deg);
  }
  70% {
    transform: translateX(-3px) rotate(-3deg);
  }
}

@keyframes mood-dizzy-wobble {
  0%,
  100% {
    transform: rotate(-4deg) translateX(-1.5px);
  }
  50% {
    transform: rotate(4deg) translateX(1.5px);
  }
}

@keyframes mood-confused-tilt {
  0%,
  100% {
    transform: rotate(0deg);
  }
  35%,
  65% {
    transform: rotate(-8deg) translateY(-1px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .animate-float,
  .animate-pulse-slow,
  .action-jump .robot-motion,
  .action-jump .robot-shadow,
  .action-light .robot-glow-area,
  .action-turn_l .robot-motion,
  .action-turn_r .robot-motion,
  .mood-win .robot-motion,
  .mood-bonk .robot-motion,
  .mood-dizzy .robot-motion,
  .mood-confused .robot-motion {
    animation: none !important;
  }
}
</style>
