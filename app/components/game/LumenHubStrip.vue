<script setup lang="ts">
import type { BarkRule, NarrativeMood } from "#shared/schemas/narrative.zod";
import type { LumenExpression } from "./LumenAvatar.vue";
import { computed, shallowRef } from "vue";
import { useI18n } from "vue-i18n";
import FieldJournalModal from "~/components/game/FieldJournalModal.vue";
import LumenAvatar from "~/components/game/LumenAvatar.vue";
import { useLocalize } from "~/composables/useLocalize";
import { useLumenChirp } from "~/composables/useLumenChirp";
import { useNarrativeStore } from "~/stores/narrative";

const { t } = useI18n();
const { localize } = useLocalize();
const narrativeStore = useNarrativeStore();
const { chirp } = useLumenChirp();

const isJournalOpen = shallowRef(false);
const currentBark = computed<BarkRule | null>(() => narrativeStore.pickBark("hub"));

const moodToExpression = (mood: NarrativeMood | undefined): LumenExpression => {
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

const moodAccent = (mood: NarrativeMood | undefined): string => {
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

function handleBarkTap(): void {
  const bark = narrativeStore.pickBark("hub", {}, true);
  chirp(bark?.mood ?? "calm");
}

function openJournal(): void {
  isJournalOpen.value = true;
}
</script>

<template>
  <div
    data-testid="lumen-hub-strip"
    class="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-[#252E4C] bg-[#0E111B]/80 px-3 py-2"
  >
    <button
      type="button"
      data-testid="lumen-hub-bark-btn"
      class="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer group"
      @click="handleBarkTap"
    >
      <div class="shrink-0 transition-transform duration-150 group-hover:scale-105">
        <LumenAvatar
          :expression="moodToExpression(currentBark?.mood)"
          :accent-hex="moodAccent(currentBark?.mood)"
          size="sm"
        />
      </div>
      <div class="min-w-0 flex-1">
        <span
          class="block text-[10px] font-display font-bold uppercase tracking-wider text-mint-300"
        >
          Lumen
        </span>
        <ClientOnly>
          <p class="truncate sm:whitespace-normal text-[11px] text-stone-200 leading-snug">
            {{ currentBark ? localize(currentBark.text) : t("narrative.defaultHubBark") }}
          </p>
          <template #fallback>
            <p class="text-[11px] text-stone-400">{{ t("narrative.defaultHubBark") }}</p>
          </template>
        </ClientOnly>
      </div>
    </button>

    <button
      type="button"
      data-testid="open-field-journal-btn"
      class="relative shrink-0 inline-flex items-center gap-1.5 rounded-md border border-mint-300/45 bg-mint-300/10 px-2.5 py-1.5 text-[11px] font-display font-bold uppercase tracking-wider text-mint-200 hover:bg-mint-300/20 transition-colors cursor-pointer"
      @click="openJournal"
    >
      <UIcon name="i-ph-book-open-text-bold" class="h-3.5 w-3.5" />
      <span>{{ t("codex.openButton") }}</span>
      <ClientOnly>
        <span
          v-if="narrativeStore.unreadCodexCount > 0"
          data-testid="codex-unread-pip"
          class="ml-0.5 rounded-full bg-amber-300 px-1.5 py-0.2 font-mono text-[9px] font-bold text-[#0E111B]"
        >
          {{ narrativeStore.unreadCodexCount }}
        </span>
      </ClientOnly>
    </button>

    <FieldJournalModal :open="isJournalOpen" @close="isJournalOpen = false" />
  </div>
</template>
