<script setup lang="ts">
export type LumenExpression = "idle" | "thinking" | "spark" | "swirl" | "curious" | "celebrate";

const props = withDefaults(
  defineProps<{
    expression?: LumenExpression;
    accentHex: string;
    size?: "sm" | "md";
    animated?: boolean;
  }>(),
  {
    expression: "idle",
    size: "md",
    animated: true,
  },
);
</script>

<template>
  <svg
    viewBox="0 0 48 48"
    :class="props.size === 'sm' ? 'w-8 h-8 overflow-visible' : 'w-9 h-9 overflow-visible'"
    aria-hidden="true"
  >
    <!-- Rotating Runic Halo -->
    <circle
      cx="24"
      cy="24"
      r="16"
      fill="none"
      :stroke="props.accentHex"
      stroke-width="1.4"
      stroke-dasharray="4 3"
      opacity="0.75"
      class="wisp-halo"
      :class="props.animated && props.expression === 'thinking' ? 'wisp-halo-spin' : ''"
    />

    <!-- Inner Bioluminescent Glow -->
    <circle cx="24" cy="24" r="11" :fill="props.accentHex" opacity="0.12" class="wisp-glow" />

    <!-- Wisp Flame / Teardrop Core -->
    <path
      d="M24 9 C31 12, 35 18, 34 26 C33 32, 28 36, 24 38 C20 36, 15 32, 14 26 C13 18, 17 12, 24 9 Z"
      fill="#161C2E"
      :stroke="props.accentHex"
      stroke-width="1.9"
      class="wisp-core"
    />

    <!-- Interruptible Expression Crossfade -->
    <Transition name="lumen-face" mode="out-in">
      <!-- Celebrate Crescent Eyes -->
      <g v-if="props.expression === 'celebrate'" key="celebrate" class="lumen-face-group">
        <path
          d="M17.5 23.5 Q20 20 22.5 23.5"
          fill="none"
          stroke="#FBBF24"
          stroke-width="2"
          stroke-linecap="round"
        />
        <path
          d="M25.5 23.5 Q28 20 30.5 23.5"
          fill="none"
          stroke="#FBBF24"
          stroke-width="2"
          stroke-linecap="round"
        />
        <path
          d="M21 28 Q24 31 27 28"
          fill="none"
          stroke="#FBBF24"
          stroke-width="1.6"
          stroke-linecap="round"
        />
        <circle cx="11" cy="12" r="1.5" fill="#FBBF24" />
        <circle cx="37" cy="13" r="1.3" fill="#FBBF24" />
      </g>

      <!-- Swirl / Loop Eyes -->
      <g v-else-if="props.expression === 'swirl'" key="swirl" class="lumen-face-group">
        <circle cx="20" cy="23" r="2.4" fill="none" stroke="#C4B5FD" stroke-width="1.6" />
        <circle cx="20" cy="23" r="0.8" fill="#C4B5FD" />
        <circle cx="28" cy="23" r="2.4" fill="none" stroke="#C4B5FD" stroke-width="1.6" />
        <circle cx="28" cy="23" r="0.8" fill="#C4B5FD" />
        <path
          d="M21.5 29 Q24 27.5 26.5 29"
          fill="none"
          stroke="#C4B5FD"
          stroke-width="1.4"
          stroke-linecap="round"
        />
      </g>

      <!-- Spark / Startled Eyes -->
      <g v-else-if="props.expression === 'spark'" key="spark" class="lumen-face-group">
        <path
          d="M18.5 21 L22 23 L18.5 25"
          fill="none"
          stroke="#FBBF24"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <path
          d="M29.5 21 L26 23 L29.5 25"
          fill="none"
          stroke="#FBBF24"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <circle cx="24" cy="29" r="1.4" fill="none" stroke="#FBBF24" stroke-width="1.4" />
      </g>

      <!-- Thinking / Executing Eyes -->
      <g v-else-if="props.expression === 'thinking'" key="thinking" class="lumen-face-group">
        <rect x="18" y="22" width="4.2" height="2.2" rx="1.1" fill="#38BDF8" />
        <rect x="25.8" y="22" width="4.2" height="2.2" rx="1.1" fill="#38BDF8" />
        <circle cx="24" cy="28.8" r="1" fill="#38BDF8" opacity="0.85" />
      </g>

      <!-- Idle / Curious Expressive Eyes with gentle blink -->
      <g v-else :key="props.expression" class="lumen-face-group">
        <g :class="props.animated ? 'wisp-eyes-blink' : ''">
          <circle cx="20.2" cy="23" r="2.1" :fill="props.accentHex" />
          <circle cx="27.8" cy="23" r="2.1" :fill="props.accentHex" />
          <circle cx="20.9" cy="22.3" r="0.65" fill="#FFFFFF" opacity="0.9" />
          <circle cx="28.5" cy="22.3" r="0.65" fill="#FFFFFF" opacity="0.9" />
        </g>
        <path
          v-if="props.expression === 'curious'"
          d="M22 29 Q24 28 26 29.5"
          fill="none"
          :stroke="props.accentHex"
          stroke-width="1.4"
          stroke-linecap="round"
        />
        <path
          v-else
          d="M21.8 28.2 Q24 29.8 26.2 28.2"
          fill="none"
          :stroke="props.accentHex"
          stroke-width="1.4"
          stroke-linecap="round"
          opacity="0.85"
        />
      </g>
    </Transition>
  </svg>
</template>

<style scoped>
.wisp-halo,
.wisp-core {
  transition:
    stroke 180ms ease,
    opacity 180ms ease;
}

.wisp-glow {
  transition:
    fill 180ms ease,
    opacity 180ms ease;
}

.lumen-face-group {
  transform-origin: 24px 25px;
}

.lumen-face-enter-active {
  transition:
    opacity 140ms var(--ease-out),
    transform 140ms var(--ease-out);
}

.lumen-face-leave-active {
  transition:
    opacity 100ms var(--ease-out),
    transform 100ms var(--ease-out);
}

.lumen-face-enter-from,
.lumen-face-leave-to {
  opacity: 0;
  transform: scale(0.94);
}

@keyframes wisp-blink {
  0%,
  92%,
  100% {
    transform: scaleY(1);
  }
  96% {
    transform: scaleY(0.12);
  }
}

@keyframes wisp-spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

@keyframes wisp-halo-fade {
  0%,
  100% {
    opacity: 0.45;
  }
  50% {
    opacity: 0.85;
  }
}

.wisp-eyes-blink {
  transform-origin: 24px 23px;
  animation: wisp-blink 4.6s ease-in-out infinite;
}

.wisp-halo-spin {
  transform-origin: 24px 24px;
  animation: wisp-spin 5s linear infinite;
}

@media (prefers-reduced-motion: reduce) {
  .wisp-eyes-blink {
    animation: none;
  }

  .wisp-halo-spin {
    animation: wisp-halo-fade 2.4s ease-in-out infinite;
  }

  .lumen-face-enter-active,
  .lumen-face-leave-active {
    transition: opacity 120ms ease;
  }

  .lumen-face-enter-from,
  .lumen-face-leave-to {
    transform: none;
  }
}
</style>
