<script setup lang="ts">
import type { UseTourReturn } from "@nuxt/ui/composables/useTour";
import { useElementBounding, useWindowSize } from "@vueuse/core";
import { computed, nextTick, watch } from "vue";

const props = withDefaults(
  defineProps<{
    tour: UseTourReturn;
    hasTarget?: boolean;
    padding?: number;
  }>(),
  {
    hasTarget: false,
    padding: 8,
  },
);

const target = computed(() => {
  const el = props.tour.reference.value;
  return el && el instanceof Element ? (el as HTMLElement) : null;
});

const {
  top,
  left,
  width: targetWidth,
  height: targetHeight,
  update: updateTargetBounding,
} = useElementBounding(target);
const { width, height } = useWindowSize();

// Keep the spotlight hole aligned immediately on viewport resize
watch([width, height], async () => {
  if (!props.tour.open.value) return;
  await nextTick();
  updateTargetBounding();
});

const targetRadius = computed(() =>
  target.value ? Number.parseFloat(getComputedStyle(target.value).borderTopLeftRadius) || 0 : 0,
);

const hole = computed(() => {
  if (!target.value?.isConnected || targetWidth.value === 0 || targetHeight.value === 0) {
    return null;
  }
  const p = props.padding;
  const w = targetWidth.value + p * 2;
  const h = targetHeight.value + p * 2;
  const r = targetRadius.value > 0 ? targetRadius.value + p : 8;
  return { x: left.value - p, y: top.value - p, w, h, r: Math.min(r, w / 2, h / 2) };
});

const clipPath = computed(() => {
  if (!hole.value) {
    return undefined;
  }
  const { x, y, w, h, r } = hole.value;
  return `path(evenodd, "M0 0H${width.value}V${height.value}H0Z M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}Z")`;
});
</script>

<template>
  <Teleport to="body">
    <Transition name="tour-spotlight-fade" appear>
      <div v-if="tour.open.value" class="fixed inset-0 z-40 pointer-events-none">
        <div
          aria-hidden="true"
          data-testid="tour-spotlight-backdrop"
          class="fixed inset-0 bg-[#07090F]/70 backdrop-blur-[1px]"
          :class="props.hasTarget && !hole ? 'pointer-events-none' : 'pointer-events-auto'"
          :style="{ clipPath }"
        />
        <div
          v-if="hole"
          aria-hidden="true"
          data-testid="tour-spotlight-ring"
          class="tour-spotlight-ring fixed top-0 left-0 pointer-events-none ring-2 ring-mint-300 shadow-[0_0_24px_rgba(140,229,198,0.45)]"
          :style="{
            width: `${hole.w}px`,
            height: `${hole.h}px`,
            borderRadius: `${hole.r}px`,
            transform: `translate(${hole.x}px, ${hole.y}px)`,
          }"
        />
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.tour-spotlight-fade-enter-active {
  transition: opacity 180ms var(--ease-out);
}

.tour-spotlight-fade-leave-active {
  transition: opacity 140ms var(--ease-out);
}

.tour-spotlight-fade-enter-from,
.tour-spotlight-fade-leave-to {
  opacity: 0;
}

.tour-spotlight-ring {
  transition:
    transform 240ms var(--ease-in-out),
    width 240ms var(--ease-in-out),
    height 240ms var(--ease-in-out),
    border-radius 240ms var(--ease-in-out);
}

.tour-spotlight-ring::after {
  content: "";
  position: absolute;
  inset: -4px;
  border-radius: inherit;
  border: 2px solid rgba(140, 229, 198, 0.65);
  pointer-events: none;
  animation: tour-ring-pulse 2.2s ease-in-out infinite;
}

@keyframes tour-ring-pulse {
  0%,
  100% {
    opacity: 0.28;
    transform: scale(1);
  }
  50% {
    opacity: 0.75;
    transform: scale(1.03);
  }
}

@media (prefers-reduced-motion: reduce) {
  .tour-spotlight-ring {
    transition: none;
  }

  .tour-spotlight-ring::after {
    animation: none;
    opacity: 0.55;
    transform: none;
  }
}
</style>
