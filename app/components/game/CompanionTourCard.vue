<script setup lang="ts">
import type { LumenMood, OpeningTourStep } from "~/composables/game/useOpeningTutorial";
import { nextTick, onMounted, ref, watch } from "vue";
import LumenAvatar from "~/components/game/LumenAvatar.vue";
import { useSafeI18n } from "~/composables/useLocalize";

export interface TourProgressState {
  current: number;
  target: number;
  text: string;
  done: boolean;
}

const props = withDefaults(
  defineProps<{
    step: OpeningTourStep;
    stepIndex: number;
    stepTotal: number;
    hasPrev: boolean;
    hasNext: boolean;
    mood: LumenMood;
    accentHex: string;
    nextLabel: string;
    progressState?: TourProgressState | null;
    compact?: boolean;
  }>(),
  {
    progressState: null,
    compact: false,
  },
);

const emit = defineEmits<{
  (e: "next"): void;
  (e: "prev"): void;
  (e: "skip"): void;
}>();

const { t } = useSafeI18n({
  "tutorial.companionName": "Lumen · Écho-Gardien",
  "tutorial.skip": "Passer",
  "tutorial.prev": "Retour",
});

const cardRef = ref<HTMLElement | null>(null);

async function focusPrimaryAction(): Promise<void> {
  await nextTick();
  const focusBtn = () => {
    const nextBtn = cardRef.value?.querySelector<HTMLButtonElement>(
      '[data-testid="tour-next-btn"]',
    );
    if (nextBtn && document.activeElement !== nextBtn) {
      nextBtn.focus({ preventScroll: true });
    }
  };
  focusBtn();
  if (typeof requestAnimationFrame === "function") {
    requestAnimationFrame(focusBtn);
  }
}

onMounted(() => {
  void focusPrimaryAction();
});

watch(
  () => props.step.id,
  () => {
    void focusPrimaryAction();
  },
);
</script>

<template>
  <div
    ref="cardRef"
    data-testid="companion-tour-card"
    class="pointer-events-auto rounded-xl bg-[#121726]/98 backdrop-blur-xl border-2 border-mint-300/60 shadow-[0_20px_50px_-10px_rgba(4,6,12,0.95)] text-stone-100"
    :class="
      props.compact
        ? 'w-full max-w-[420px] p-3'
        : 'w-[300px] sm:w-[340px] max-w-[calc(100vw-2rem)] p-4'
    "
  >
    <div
      class="flex items-start justify-between gap-2.5"
      :class="props.compact ? 'mb-1.5' : 'mb-2.5'"
    >
      <div class="flex items-center gap-2.5 min-w-0">
        <div
          class="relative w-10 h-10 shrink-0 rounded-full border-2 flex items-center justify-center bg-[#161C2E]"
          :class="props.step.id === 'awakening' ? 'tour-awaken-avatar' : ''"
          :style="{
            borderColor: `${props.accentHex}cc`,
            boxShadow: `0 0 18px ${props.accentHex}44`,
          }"
        >
          <LumenAvatar :expression="props.mood" :accent-hex="props.accentHex" size="sm" />
        </div>

        <div class="min-w-0" :class="props.step.id === 'awakening' ? 'tour-awaken-copy' : ''">
          <p class="text-[10px] font-mono font-bold uppercase tracking-wider text-mint-300/85">
            {{ t("tutorial.companionName") }}
          </p>
          <Transition name="tour-step-copy" mode="out-in">
            <h3
              :key="props.step.id"
              class="text-sm font-display font-bold text-stone-100 leading-tight truncate"
            >
              {{ t(props.step.titleKey) }}
            </h3>
          </Transition>
        </div>
      </div>

      <div class="flex flex-col items-end gap-0.5 shrink-0">
        <span class="text-[10px] font-mono font-bold tabular-nums text-stone-400">
          {{ props.stepIndex + 1 }}/{{ props.stepTotal }}
        </span>
        <button
          type="button"
          data-testid="tour-skip-btn"
          class="tap-target-expand inline-flex items-center justify-end min-h-7 px-1.5 -mr-1.5 rounded text-[11px] sm:text-[10px] font-mono text-stone-400 hover:text-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-300/70 underline underline-offset-2 cursor-pointer transition-colors"
          @click="emit('skip')"
        >
          {{ t("tutorial.skip") }}
        </button>
      </div>
    </div>

    <div :class="props.step.id === 'awakening' ? 'tour-awaken-copy' : ''">
      <Transition name="tour-step-copy" mode="out-in">
        <p
          :key="props.step.id"
          data-testid="tour-step-body"
          class="text-xs text-stone-200 leading-relaxed"
          :class="props.compact ? 'mb-2' : 'mb-3'"
        >
          {{ t(props.step.bodyKey) }}
        </p>
      </Transition>
    </div>

    <div
      v-if="props.progressState"
      data-testid="tour-progress-badge"
      class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-mono font-bold tabular-nums"
      :class="[
        props.compact ? 'mb-2' : 'mb-3',
        props.progressState.done
          ? 'border-mint-300/55 bg-mint-400/15 text-mint-200'
          : 'border-sky-300/45 bg-sky-400/12 text-sky-200',
      ]"
    >
      <span class="inline-flex items-center gap-0.5" aria-hidden="true">
        <span
          v-for="n in props.progressState.target"
          :key="n"
          class="inline-block text-xs leading-none"
          :class="
            n <= props.progressState.current
              ? 'tour-rune-pip--lit text-mint-300'
              : 'text-sky-300/60'
          "
        >
          {{ n <= props.progressState.current ? "◆" : "◇" }}
        </span>
      </span>
      <span>{{ props.progressState.text }}</span>
    </div>

    <div
      class="flex items-center justify-between gap-2 pt-1"
      :class="props.step.id === 'awakening' ? 'tour-awaken-actions' : ''"
    >
      <UButton
        data-testid="tour-prev-btn"
        variant="outline"
        color="neutral"
        size="xs"
        :disabled="!props.hasPrev"
        class="tour-action-btn min-h-10 sm:min-h-8 px-3.5 sm:px-3 border-[#3E4C6E] bg-[#0E111B] text-stone-200 hover:border-mint-300 font-mono text-[11px] sm:text-[10px] cursor-pointer disabled:opacity-35"
        @click="emit('prev')"
      >
        {{ t("tutorial.prev") }}
      </UButton>

      <UButton
        data-testid="tour-next-btn"
        color="primary"
        variant="solid"
        size="xs"
        class="tour-action-btn min-h-10 sm:min-h-8 px-4 sm:px-3.5 bg-mint-300 hover:bg-mint-200 text-[#0E111B] font-display font-bold uppercase tracking-wider text-[11px] sm:text-[10px] cursor-pointer"
        @click="emit('next')"
      >
        {{ props.nextLabel }}
      </UButton>
    </div>
  </div>
</template>

<style scoped>
.tour-action-btn {
  transition:
    transform 140ms var(--ease-out),
    background-color 150ms ease,
    border-color 150ms ease,
    color 150ms ease;
}

.tour-action-btn:not(:disabled):active {
  transform: scale(0.97);
}

.tour-step-copy-enter-active {
  transition:
    opacity 160ms var(--ease-out),
    transform 160ms var(--ease-out);
}

.tour-step-copy-leave-active {
  transition:
    opacity 110ms var(--ease-out),
    transform 110ms var(--ease-out);
}

.tour-step-copy-enter-from {
  opacity: 0;
  transform: translateY(4px);
}

.tour-step-copy-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@keyframes tour-pop-in {
  from {
    opacity: 0;
    transform: translateY(6px) scale(0.96);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.tour-awaken-avatar {
  animation: tour-pop-in 220ms var(--ease-out) both;
}

.tour-awaken-copy {
  animation: tour-pop-in 220ms var(--ease-out) 50ms both;
}

.tour-awaken-actions {
  animation: tour-pop-in 200ms var(--ease-out) 100ms both;
}

@keyframes tour-rune-pip-pop {
  0% {
    opacity: 0.4;
    transform: scale(0.85);
  }
  60% {
    opacity: 1;
    transform: scale(1.18);
  }
  100% {
    opacity: 1;
    transform: scale(1);
  }
}

.tour-rune-pip--lit {
  animation: tour-rune-pip-pop 200ms var(--ease-out) both;
}

@media (prefers-reduced-motion: reduce) {
  .tour-action-btn {
    transition:
      background-color 150ms ease,
      border-color 150ms ease,
      color 150ms ease;
  }

  .tour-action-btn:not(:disabled):active {
    transform: none;
  }

  .tour-step-copy-enter-active,
  .tour-step-copy-leave-active {
    transition: opacity 140ms ease;
  }

  .tour-step-copy-enter-from,
  .tour-step-copy-leave-to {
    transform: none;
  }

  .tour-awaken-avatar,
  .tour-awaken-copy,
  .tour-awaken-actions {
    animation: tour-fade-only 150ms ease both;
  }

  .tour-rune-pip--lit {
    animation: none;
  }
}

@keyframes tour-fade-only {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
</style>
