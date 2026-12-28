<script setup lang="ts">
import type { UseTourReturn } from "@nuxt/ui/composables/useTour";
import type { TourProgressState } from "~/components/game/CompanionTourCard.vue";
import type { LumenMood, OpeningTourStep } from "~/composables/game/useOpeningTutorial";
import { useWindowSize } from "@vueuse/core";
import { computed } from "vue";
import CompanionTourCard from "~/components/game/CompanionTourCard.vue";
import { useSafeI18n } from "~/composables/useLocalize";
import TourSpotlight from "./TourSpotlight.vue";

const props = defineProps<{
  tour: UseTourReturn;
  step?: OpeningTourStep;
  moveCount: number;
  lightCount: number;
}>();

const emit = defineEmits<{
  (e: "next"): void;
  (e: "prev"): void;
  (e: "skip"): void;
}>();

const { t } = useSafeI18n({
  "tutorial.next": "Suivant",
  "tutorial.awaken": "Éveiller",
  "tutorial.finish": "C'est parti !",
  "tutorial.progressMove": "{current}/{target} Avancer",
  "tutorial.progressLight": "{current}/{target} Allumer",
});

const mood = computed<LumenMood>(() => props.step?.mood ?? "idle");

const accentHex = computed<string>(() => {
  switch (mood.value) {
    case "celebrate":
    case "spark":
      return "#FBBF24";
    case "curious":
      return "#A78BFA";
    case "thinking":
      return "#38BDF8";
    default:
      return "#8CE5C6";
  }
});

const nextLabel = computed<string>(() => {
  if (props.step?.id === "awakening") {
    return t("tutorial.awaken");
  }
  if (!props.tour.hasNext.value) {
    return t("tutorial.finish");
  }
  return t("tutorial.next");
});

const { width: viewportWidth } = useWindowSize();

const isCenteredIntro = computed<boolean>(() => Boolean(props.step && props.step.target === null));
const isFloatingStageCard = computed<boolean>(() => Boolean(props.step?.id === "goal"));
const usesOverlayCard = computed<boolean>(() => isCenteredIntro.value || isFloatingStageCard.value);
const usesMobileTopDock = computed<boolean>(
  () => viewportWidth.value < 1024 && !usesOverlayCard.value && Boolean(props.step),
);

const overlayModeKey = computed<"intro" | "stage" | "dock">(() => {
  if (isCenteredIntro.value) return "intro";
  if (isFloatingStageCard.value) return "stage";
  return "dock";
});

const overlayPositionClass = computed<string>(() => {
  if (isFloatingStageCard.value) {
    return "items-end p-4 pb-16 sm:pb-20";
  }
  if (usesMobileTopDock.value) {
    return "items-start pt-[calc(3.5rem+env(safe-area-inset-top,0px))] px-3";
  }
  return "items-center p-4";
});

const popoverSide = computed<"top" | "right" | "bottom" | "left">(() => {
  if (viewportWidth.value < 1024) {
    return "top";
  }
  return props.step?.side ?? "bottom";
});

const progressState = computed<TourProgressState | null>(() => {
  const step = props.step;
  if (!step?.command || !step.targetCount) {
    return null;
  }
  const rawCount = step.command === "MOVE" ? props.moveCount : props.lightCount;
  const current = Math.min(step.targetCount, rawCount);
  const key = step.command === "MOVE" ? "tutorial.progressMove" : "tutorial.progressLight";
  return {
    current,
    target: step.targetCount,
    text: t(key, { current, target: step.targetCount }),
    done: rawCount >= step.targetCount,
  };
});
</script>

<template>
  <TourSpotlight :tour="tour" :has-target="Boolean(step?.target)" />

  <!-- Centered Intro, Floating Stage Card, and Mobile (<1024px) Top-Docked Interactive Strip -->
  <Teleport to="body">
    <div
      class="fixed inset-0 z-50 flex justify-center pointer-events-none"
      :class="overlayPositionClass"
    >
      <Transition name="tour-card-fade" mode="out-in" appear>
        <CompanionTourCard
          v-if="tour.open.value && (usesOverlayCard || usesMobileTopDock) && step"
          :key="overlayModeKey"
          :step="step"
          :step-index="tour.index.value"
          :step-total="tour.total.value"
          :has-prev="tour.hasPrev.value"
          :has-next="tour.hasNext.value"
          :mood="mood"
          :accent-hex="accentHex"
          :next-label="nextLabel"
          :progress-state="progressState"
          :compact="usesMobileTopDock"
          @next="emit('next')"
          @prev="emit('prev')"
          @skip="emit('skip')"
        />
      </Transition>
    </div>
  </Teleport>

  <!-- Desktop Anchored Step Popover (>= 1024px) -->
  <UPopover
    :open="tour.open.value && !usesOverlayCard && !usesMobileTopDock"
    :reference="tour.reference.value"
    :content="{
      side: popoverSide,
      align: 'center',
      sideOffset: 16,
      collisionPadding: { top: 68, right: 16, bottom: 16, left: 16 },
      sticky: 'always',
    }"
    :dismissible="false"
    :ui="{
      content: 'z-50 p-0 bg-transparent border-0 shadow-none ring-0 rounded-xl focus:outline-none',
    }"
    arrow
  >
    <template #content>
      <CompanionTourCard
        v-if="step"
        class="tour-popover-card"
        :step="step"
        :step-index="tour.index.value"
        :step-total="tour.total.value"
        :has-prev="tour.hasPrev.value"
        :has-next="tour.hasNext.value"
        :mood="mood"
        :accent-hex="accentHex"
        :next-label="nextLabel"
        :progress-state="progressState"
        @next="emit('next')"
        @prev="emit('prev')"
        @skip="emit('skip')"
      />
    </template>
  </UPopover>
</template>

<style scoped>
.tour-card-fade-enter-active {
  transition:
    opacity 200ms var(--ease-out),
    transform 200ms var(--ease-out);
}

.tour-card-fade-leave-active {
  transition:
    opacity 140ms var(--ease-out),
    transform 140ms var(--ease-out);
}

.tour-card-fade-enter-from {
  opacity: 0;
  transform: translateY(8px) scale(0.95);
}

.tour-card-fade-leave-to {
  opacity: 0;
  transform: translateY(6px) scale(0.96);
}

@keyframes tour-popover-in {
  from {
    opacity: 0;
    transform: translateY(6px) scale(0.95);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.tour-popover-card {
  transform-origin: var(--reka-popover-content-transform-origin, center);
  animation: tour-popover-in 180ms var(--ease-out) both;
}

@media (prefers-reduced-motion: reduce) {
  .tour-card-fade-enter-active,
  .tour-card-fade-leave-active {
    transition: opacity 150ms ease;
  }

  .tour-card-fade-enter-from,
  .tour-card-fade-leave-to {
    transform: none;
  }

  .tour-popover-card {
    animation: tour-popover-fade 150ms ease both;
  }
}

@keyframes tour-popover-fade {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
</style>
