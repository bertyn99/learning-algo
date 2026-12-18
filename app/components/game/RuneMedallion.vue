<script setup lang="ts">
import { computed, useId } from "vue";

const props = withDefaults(
  defineProps<{
    family: "sequence" | "loop" | "condition" | "variable" | "voice" | "procedure";
    iterations?: number;
    size?: "sm" | "md";
    active?: boolean;
    showCount?: boolean;
  }>(),
  {
    iterations: 2,
    size: "md",
    active: false,
    showCount: false,
  },
);

const sizeClass = computed(() => (props.size === "sm" ? "w-6 h-6" : "w-9 h-9"));

const clampedIterations = computed(() => Math.max(1, Math.min(9, Math.round(props.iterations))));

const dishGlowId = `rune-dish-glow-${useId()}`;

const loopPipCoords = computed(() => {
  const total = clampedIterations.value;
  const coords: { x: number; y: number }[] = [];
  const radius = 9.4;
  for (let i = 0; i < total; i++) {
    const angle = (-90 + (i * 360) / total) * (Math.PI / 180);
    coords.push({
      x: 18 + Math.cos(angle) * radius,
      y: 16.2 + Math.sin(angle) * radius,
    });
  }
  return coords;
});

const accentGlowColor = computed(() => {
  switch (props.family) {
    case "sequence":
      return "#8CE5C6";
    case "loop":
      return "#F59E0B";
    case "condition":
      return "#C084FC";
    case "variable":
      return "#38BDF8";
    case "voice":
      return "#FB7185";
    case "procedure":
      return "#34D399";
    default:
      return "#8CE5C6";
  }
});
</script>

<template>
  <svg
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    class="rune-medallion shrink-0 select-none drop-shadow-[0_2px_4px_rgba(7,9,15,0.92)]"
    :class="[sizeClass, { 'rune-medallion--active': active }]"
  >
    <defs>
      <radialGradient :id="dishGlowId" cx="50%" cy="46%" r="54%">
        <stop offset="0%" :stop-color="accentGlowColor" stop-opacity="0.95" />
        <stop offset="55%" :stop-color="accentGlowColor" stop-opacity="0.38" />
        <stop offset="100%" :stop-color="accentGlowColor" stop-opacity="0" />
      </radialGradient>
    </defs>

    <!-- 3D Beveled Stone Coin Base (matching Algorithmic Rune System Grimoire) -->
    <!-- Lower cylindrical stone coin thickness / rim -->
    <ellipse
      cx="18"
      cy="20.2"
      rx="15"
      ry="14.2"
      fill="#101422"
      stroke="#090C14"
      stroke-width="1.8"
    />
    <!-- Chiseled vertical cracks along the stone rim -->
    <path
      d="M7.5 24.8 L7.9 28.4 M27.8 25.1 L27.3 28.6 M16.4 30.6 L16.5 34.1"
      stroke="#090C14"
      stroke-width="1.2"
      stroke-linecap="round"
      opacity="0.85"
    />

    <!-- Top slate stone medallion face -->
    <circle cx="18" cy="16.2" r="14.6" fill="#252E4C" stroke="#090C14" stroke-width="1.8" />
    <!-- Top-left slate bevel catchlight arc -->
    <path
      d="M6.4 22.4 A12.9 12.9 0 0 1 26.8 6.1"
      stroke="#47587E"
      stroke-width="1.5"
      stroke-linecap="round"
      opacity="0.9"
    />
    <!-- Subtle carved stone chip notches on outer bezel -->
    <path
      d="M8.2 6.8 L10.1 8.8 M27.8 24.2 L25.8 22.4 M5.1 17.8 L7.1 17.4 M24.2 4.6 L23.5 6.8"
      stroke="#090C14"
      stroke-width="1.2"
      stroke-linecap="round"
      opacity="0.8"
    />

    <!-- Recessed inner slate dish -->
    <circle cx="18" cy="16.2" r="11.2" fill="#121726" stroke="#090C14" stroke-width="1.5" />
    <!-- Subtle inner bottom-right lip catchlight -->
    <path
      d="M11.1 24.7 A10.6 10.6 0 0 0 27.1 10.2"
      stroke="#3E4C6E"
      stroke-width="1"
      stroke-linecap="round"
      opacity="0.55"
    />
    <!-- Radial bioluminescent dish glow -->
    <circle cx="18" cy="16.2" r="10.4" :fill="`url(#${dishGlowId})`" class="rune-medallion__glow" />

    <!-- Sequence Rune: Carved Seafoam-Mint forward chevron (>) -->
    <template v-if="family === 'sequence'">
      <path
        d="M14.2 9.4 L23.8 16.2 L14.2 23.0 L12.0 20.6 L18.2 16.2 L12.0 11.8 Z"
        fill="#5FD4AE"
        stroke="#090C14"
        stroke-width="1.3"
        stroke-linejoin="round"
      />
      <path
        d="M14.5 10.8 L22.0 16.2 L14.5 21.6 L13.2 20.2 L18.8 16.2 L13.2 12.2 Z"
        fill="#8CE5C6"
      />
      <path
        d="M14.8 12.2 L20.4 16.2 L14.8 20.2"
        stroke="#D1FAE5"
        stroke-width="1.15"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </template>

    <!-- Loop Rune: Molten-Amber Ouroboros serpent ring + perimeter ember pips -->
    <template v-else-if="family === 'loop'">
      <!-- Glowing ember pip dots around perimeter -->
      <circle
        v-for="(pip, idx) in loopPipCoords"
        :key="idx"
        :cx="pip.x"
        :cy="pip.y"
        r="1.05"
        fill="#FEF08A"
        opacity="0.95"
      />
      <!-- Ouroboros serpent body -->
      <path
        d="M18.2 9.5 A6.7 6.7 0 1 1 12.2 19.6"
        stroke="#F59E0B"
        stroke-width="2.6"
        stroke-linecap="round"
      />
      <path
        d="M18.2 9.5 A6.7 6.7 0 1 1 12.8 19.0"
        stroke="#FDE047"
        stroke-width="1.15"
        stroke-linecap="round"
        opacity="0.92"
      />
      <!-- Ouroboros dragon/serpent head biting tail -->
      <polygon
        points="14.8,8.2 19.8,7.3 19.6,11.6 15.8,11.2"
        fill="#FBBF24"
        stroke="#090C14"
        stroke-width="0.95"
        stroke-linejoin="round"
      />
      <!-- Snout horn & eye -->
      <path d="M15.6 8.1 L14.5 6.8" stroke="#FDE047" stroke-width="1.1" stroke-linecap="round" />
      <circle cx="17.8" cy="9.3" r="0.65" fill="#090C14" />
      <!-- Optional central iteration count -->
      <text
        v-if="showCount"
        x="18"
        y="19.6"
        text-anchor="middle"
        fill="#FEF3C7"
        stroke="#090C14"
        stroke-width="1.6"
        paint-order="stroke"
        font-family="JetBrains Mono, monospace"
        font-size="7.6"
        font-weight="800"
      >
        {{ clampedIterations }}
      </text>
    </template>

    <!-- Condition Rune: Arcane-Violet forked split-diamond sigil -->
    <template v-else-if="family === 'condition'">
      <!-- Left split diamond wing -->
      <path
        d="M16.4 8.8 L9.8 16.2 L16.4 23.6 L16.4 20.4 L12.7 16.2 L16.4 12.0 Z"
        fill="#A855F7"
        stroke="#090C14"
        stroke-width="1.2"
        stroke-linejoin="round"
      />
      <path
        d="M15.9 10.3 L10.9 16.2 L15.9 22.1 L15.9 20.2 L12.5 16.2 L15.9 12.2 Z"
        fill="#C084FC"
      />
      <path
        d="M15.4 11.4 L11.8 16.2 L15.4 21.0"
        stroke="#F3E8FF"
        stroke-width="0.95"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <!-- Right split diamond wing -->
      <path
        d="M19.6 8.8 L26.2 16.2 L19.6 23.6 L19.6 20.4 L23.3 16.2 L19.6 12.0 Z"
        fill="#A855F7"
        stroke="#090C14"
        stroke-width="1.2"
        stroke-linejoin="round"
      />
      <path
        d="M20.1 10.3 L25.1 16.2 L20.1 22.1 L20.1 20.2 L23.5 16.2 L20.1 12.2 Z"
        fill="#C084FC"
      />
      <path
        d="M20.6 11.4 L24.2 16.2 L20.6 21.0"
        stroke="#F3E8FF"
        stroke-width="0.95"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </template>

    <!-- Variable Rune: Faceted Sapphire Memory Crystal Gem -->
    <template v-else-if="family === 'variable'">
      <polygon
        points="18,8.4 24.4,13.6 22.6,22.2 18,24.4 13.4,22.2 11.6,13.6"
        fill="#0EA5E9"
        stroke="#090C14"
        stroke-width="1.3"
        stroke-linejoin="round"
      />
      <polygon points="18,8.4 24.4,13.6 18,15.6 11.6,13.6" fill="#7DD3FC" />
      <polygon points="18,15.6 24.4,13.6 22.6,22.2 18,24.4" fill="#38BDF8" />
      <polygon points="18,11.6 21,14.6 18,21 15,14.6" fill="#E0F2FE" fill-opacity="0.72" />
    </template>

    <!-- Echo / Voice Rune: Coral-Teal Soundwave Sigil -->
    <template v-else-if="family === 'voice'">
      <circle cx="15.2" cy="16.2" r="2.6" fill="#FB7185" stroke="#090C14" stroke-width="1.15" />
      <path
        d="M19.2 12.6 Q22.2 16.2 19.2 19.8"
        stroke="#2DD4BF"
        stroke-width="1.75"
        stroke-linecap="round"
      />
      <path
        d="M22.2 10.2 Q26.2 16.2 22.2 22.2"
        stroke="#FB7185"
        stroke-width="1.5"
        stroke-linecap="round"
      />
      <path
        d="M11.6 13.8 Q9.8 16.2 11.6 18.6"
        stroke="#2DD4BF"
        stroke-width="1.35"
        stroke-linecap="round"
        opacity="0.85"
      />
    </template>

    <!-- Procedure Rune: Jade-Emerald nested shield-within-shield sigil -->
    <template v-else>
      <!-- Outer shield crest -->
      <path
        d="M18 8.7 L25.0 11.2 L23.9 18.2 C23.1 21.4, 20.4 23.4, 18 24.4 C15.6 23.4, 12.9 21.4, 12.1 18.2 L11.0 11.2 Z"
        fill="#10B981"
        fill-opacity="0.16"
        stroke="#34D399"
        stroke-width="1.8"
        stroke-linejoin="round"
      />
      <!-- Inner nested sigil -->
      <path
        d="M18 11.8 L22.0 13.2 L21.3 17.5 C20.8 19.5, 19.3 20.8, 18 21.6 C16.7 20.8, 15.2 19.5, 14.7 17.5 L14.0 13.2 Z"
        fill="#34D399"
        fill-opacity="0.28"
        stroke="#6EE7B7"
        stroke-width="1.4"
        stroke-linejoin="round"
      />
      <!-- Central keyhole / crest dot -->
      <circle cx="18" cy="16.2" r="1.45" fill="#D1FAE5" />
    </template>
  </svg>
</template>

<style scoped>
.rune-medallion {
  transition:
    transform 160ms var(--ease-out),
    filter 160ms ease;
  transform-origin: center;
}

.rune-medallion__glow {
  transition: opacity 180ms var(--ease-out);
  opacity: 0.32;
}

.rune-medallion--active {
  animation: medallion-ignite 180ms var(--ease-out);
}

.rune-medallion--active .rune-medallion__glow {
  opacity: 0.72;
}

@keyframes medallion-ignite {
  0% {
    transform: scale(1);
  }
  45% {
    transform: scale(1.06);
  }
  100% {
    transform: scale(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .rune-medallion {
    transition: opacity 150ms ease;
  }

  .rune-medallion--active {
    animation: none;
  }
}
</style>
