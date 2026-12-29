<script setup lang="ts">
import type { NarrativeMood } from "#shared/schemas/narrative.zod";
import type { LumenExpression } from "./LumenAvatar.vue";
import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import LumenAvatar from "~/components/game/LumenAvatar.vue";
import { useLocalize } from "~/composables/useLocalize";
import { useLumenChirp } from "~/composables/useLumenChirp";
import { useNarrativeStore } from "~/stores/narrative";

const { t } = useI18n();
const { localize } = useLocalize();
const narrativeStore = useNarrativeStore();
const { chirp } = useLumenChirp();

const scene = computed(() => narrativeStore.activeScene);
const node = computed(() => narrativeStore.activeNode);
const choices = computed(() => narrativeStore.activeChoices);

watch(
  () => [scene.value?.id, node.value?.id] as const,
  ([sceneId, nodeId]) => {
    if (sceneId && nodeId && node.value) {
      chirp(node.value.mood);
    }
  },
  { immediate: true },
);

const moodToExpression = (mood: NarrativeMood): LumenExpression => {
  switch (mood) {
    case "excited":
    case "proud":
      return "celebrate";
    case "curious":
      return "curious";
    case "playful":
      return "spark";
    case "worried":
      return "swirl";
    default:
      return "idle";
  }
};

const moodAccent = (mood: NarrativeMood): string => {
  switch (mood) {
    case "excited":
    case "proud":
      return "#FBBF24";
    case "curious":
    case "worried":
      return "#A78BFA";
    default:
      return "#8CE5C6";
  }
};

async function handleChoice(choiceId: string): Promise<void> {
  await narrativeStore.advanceActiveScene(choiceId);
}

async function handleNext(): Promise<void> {
  await narrativeStore.advanceActiveScene();
}

async function handleSkip(): Promise<void> {
  await narrativeStore.dismissActiveScene();
}
</script>

<template>
  <Transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="opacity-0 -translate-y-2"
    enter-to-class="opacity-100 translate-y-0"
    leave-active-class="transition duration-150 ease-out"
    leave-from-class="opacity-100 translate-y-0"
    leave-to-class="opacity-0 -translate-y-2"
  >
    <aside
      v-if="scene && node"
      data-testid="lumen-prologue-banner"
      aria-live="polite"
      class="absolute top-3 left-1/2 -translate-x-1/2 z-30 w-[min(92%,34rem)] rounded-xl border-2 border-[#3E4C6E] bg-[#121726]/95 backdrop-blur-lg p-3.5 shadow-[0_14px_40px_-10px_rgba(4,6,12,0.9)]"
    >
      <div class="flex items-start gap-3">
        <div class="shrink-0 pt-0.5">
          <LumenAvatar
            :expression="moodToExpression(node.mood)"
            :accent-hex="moodAccent(node.mood)"
            size="sm"
          />
        </div>

        <div class="min-w-0 flex-1 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span class="font-display text-[11px] font-bold uppercase tracking-wider text-mint-300">
              Lumen · {{ localize(scene.title) }}
            </span>
            <button
              type="button"
              data-testid="prologue-skip-btn"
              :aria-label="t('narrative.skip')"
              class="text-[10px] font-mono text-stone-400 hover:text-stone-100 cursor-pointer"
              @click="handleSkip"
            >
              {{ t("narrative.skip") }}
            </button>
          </div>

          <p class="text-xs text-stone-100 leading-relaxed">
            {{ localize(node.text) }}
          </p>

          <div v-if="choices.length > 0" class="flex flex-wrap gap-1.5 pt-0.5">
            <button
              v-for="choice in choices"
              :key="choice.id"
              type="button"
              :data-testid="`prologue-choice-${choice.id}`"
              class="rounded-md border border-mint-300/60 bg-mint-300/15 px-2.5 py-1 text-[11px] font-display font-bold text-mint-100 hover:bg-mint-300/25 transition-colors cursor-pointer"
              @click="handleChoice(choice.id)"
            >
              {{ localize(choice.label) }}
            </button>
          </div>

          <div v-else class="flex justify-end pt-0.5">
            <button
              type="button"
              data-testid="prologue-next-btn"
              class="inline-flex items-center gap-1 rounded-md border border-mint-300/60 bg-mint-300/20 px-2.5 py-1 text-[11px] font-display font-bold uppercase tracking-wider text-mint-100 hover:bg-mint-300/30 transition-colors cursor-pointer"
              @click="handleNext"
            >
              <span>{{ node.next ? t("narrative.next") : t("narrative.gotIt") }}</span>
              <UIcon name="i-ph-arrow-right-bold" class="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>
    </aside>
  </Transition>
</template>
