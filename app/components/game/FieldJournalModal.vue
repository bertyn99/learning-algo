<script setup lang="ts">
import type { CodexEntryView } from "~/stores/narrative";
import { computed, onBeforeUnmount, shallowRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useLocalize } from "~/composables/useLocalize";
import { useLumenChirp } from "~/composables/useLumenChirp";
import { useOverlayStack } from "~/composables/useOverlayStack";
import { useNarrativeStore } from "~/stores/narrative";

const props = defineProps<{
  open: boolean;
}>();

const emit = defineEmits<{
  (e: "close"): void;
}>();

const { t } = useI18n();
const { localize } = useLocalize();
const narrativeStore = useNarrativeStore();
const overlayStack = useOverlayStack();
const { chirp } = useLumenChirp();

const activeTab = shallowRef<"concept" | "sanctum">("concept");
const selectedId = shallowRef<string | null>(null);

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      overlayStack.push("field-journal-modal", () => emit("close"), {
        tier: "modal",
        managedByReka: true,
      });
      ensureSelection();
      chirp("calm");
    } else {
      overlayStack.pop("field-journal-modal");
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  overlayStack.pop("field-journal-modal");
});

const tabEntries = computed<CodexEntryView[]>(() =>
  narrativeStore.codexViews.filter((view) => view.entry.category === activeTab.value),
);

const unlockedCount = computed<number>(
  () => narrativeStore.codexViews.filter((view) => view.unlocked).length,
);

const architectCount = computed<number>(
  () => narrativeStore.codexViews.filter((view) => view.architectUnlocked).length,
);

const selectedView = computed<CodexEntryView | null>(
  () =>
    tabEntries.value.find((view) => view.entry.id === selectedId.value) ??
    tabEntries.value[0] ??
    null,
);

function ensureSelection(): void {
  const first = tabEntries.value.find((view) => view.unlocked) ?? tabEntries.value[0] ?? null;
  if (first) {
    selectedId.value = first.entry.id;
    if (first.unlocked && !first.isRead) {
      void narrativeStore.markCodexRead(first.entry.id);
    }
  }
}

function selectTab(tab: "concept" | "sanctum"): void {
  activeTab.value = tab;
  ensureSelection();
}

function selectEntry(view: CodexEntryView): void {
  selectedId.value = view.entry.id;
  if (view.unlocked) {
    chirp(view.architectUnlocked ? "proud" : "curious");
    if (!view.isRead) {
      void narrativeStore.markCodexRead(view.entry.id);
    }
  }
}
</script>

<template>
  <UModal
    :open="open"
    :title="t('codex.title')"
    :ui="{
      overlay: 'bg-[#07090F]/85 backdrop-blur-sm',
      content:
        'max-w-3xl rounded-xl border-2 border-[#3E4C6E] bg-[#141928] text-stone-100 shadow-[0_24px_60px_-12px_rgba(4,6,12,0.95)]',
      header: 'border-b border-[#252E4C]',
      title: 'text-stone-100 font-display font-bold tracking-wide',
      body: 'p-4 sm:p-5',
    }"
    @update:open="(val) => !val && emit('close')"
  >
    <template #body>
      <div data-testid="field-journal-modal" class="space-y-4">
        <!-- Header stats + Category tabs -->
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div
            class="flex items-center gap-1.5 rounded-lg border border-[#252E4C] bg-[#0E111B] p-1"
          >
            <button
              type="button"
              data-testid="codex-tab-concept"
              class="rounded-md px-3 py-1.5 text-xs font-display font-bold uppercase tracking-wider transition-colors cursor-pointer"
              :class="
                activeTab === 'concept'
                  ? 'bg-mint-300/20 text-mint-200 border border-mint-300/50'
                  : 'text-stone-400 hover:text-stone-200 border border-transparent'
              "
              @click="selectTab('concept')"
            >
              {{ t("codex.tabs.concepts") }}
            </button>
            <button
              type="button"
              data-testid="codex-tab-sanctum"
              class="rounded-md px-3 py-1.5 text-xs font-display font-bold uppercase tracking-wider transition-colors cursor-pointer"
              :class="
                activeTab === 'sanctum'
                  ? 'bg-amber-300/20 text-amber-200 border border-amber-300/50'
                  : 'text-stone-400 hover:text-stone-200 border border-transparent'
              "
              @click="selectTab('sanctum')"
            >
              {{ t("codex.tabs.sanctums") }}
            </button>
          </div>

          <div class="flex items-center gap-3 font-mono text-[11px] text-stone-400 tabular-nums">
            <span>
              {{
                t("codex.unlocked", {
                  count: unlockedCount,
                  total: narrativeStore.codexViews.length,
                })
              }}
            </span>
            <span class="text-amber-300">
              ✦ {{ architectCount }}/{{ narrativeStore.codexViews.length }}
            </span>
          </div>
        </div>

        <!-- Two-column Journal layout -->
        <div class="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div class="md:col-span-5 max-h-[55dvh] overflow-y-auto space-y-1.5 pr-1">
            <button
              v-for="view in tabEntries"
              :key="view.entry.id"
              type="button"
              :data-testid="`codex-entry-${view.entry.id}`"
              class="w-full flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer"
              :class="
                selectedView?.entry.id === view.entry.id
                  ? 'border-mint-300/70 bg-mint-300/10 text-stone-100'
                  : view.unlocked
                    ? 'border-[#252E4C] bg-[#0E111B]/80 text-stone-200 hover:border-[#3E4C6E]'
                    : 'border-[#1E243B] bg-[#0B0E17]/60 text-stone-500'
              "
              @click="selectEntry(view)"
            >
              <div class="flex items-center gap-2 min-w-0">
                <UIcon
                  :name="
                    view.architectUnlocked
                      ? 'i-ph-seal-check-fill'
                      : view.unlocked
                        ? 'i-ph-book-open-bold'
                        : 'i-ph-lock-simple-bold'
                  "
                  class="h-4 w-4 shrink-0"
                  :class="
                    view.architectUnlocked
                      ? 'text-amber-300'
                      : view.unlocked
                        ? 'text-mint-300'
                        : 'text-stone-600'
                  "
                />
                <span class="truncate text-xs font-display font-bold">
                  {{ view.unlocked ? localize(view.entry.title) : t("codex.lockedTitle") }}
                </span>
              </div>
              <span
                v-if="view.unlocked && !view.isRead"
                aria-hidden="true"
                class="h-2 w-2 shrink-0 rounded-full bg-amber-300"
              />
            </button>
          </div>

          <div
            v-if="selectedView"
            class="md:col-span-7 rounded-xl border border-[#252E4C] bg-[#0E111B]/90 p-4 flex flex-col justify-between gap-4"
          >
            <div v-if="selectedView.unlocked" class="space-y-3">
              <div class="flex items-center justify-between gap-2">
                <h3 class="font-display text-base font-bold text-mint-200">
                  {{ localize(selectedView.entry.title) }}
                </h3>
                <span
                  v-if="selectedView.architectUnlocked"
                  class="rounded-full border border-amber-300/60 bg-amber-300/15 px-2 py-0.5 text-[10px] font-mono font-bold uppercase text-amber-200"
                >
                  {{ t("codex.gildedBadge") }}
                </span>
              </div>

              <blockquote
                class="border-l-2 border-mint-300/50 pl-3 text-xs italic text-stone-300 leading-relaxed"
              >
                « {{ localize(selectedView.entry.vignette) }} »
              </blockquote>

              <p class="text-xs text-stone-200 leading-relaxed">
                {{ localize(selectedView.entry.summary) }}
              </p>

              <!-- Gilded Architect Margin Note -->
              <div
                data-testid="codex-architect-note"
                class="rounded-lg border p-3 space-y-1"
                :class="
                  selectedView.architectUnlocked
                    ? 'border-amber-300/60 bg-amber-300/10 text-amber-50'
                    : 'border-[#252E4C] bg-[#141928]/70 text-stone-400'
                "
              >
                <div
                  class="flex items-center gap-1.5 text-[11px] font-display font-bold uppercase tracking-wider"
                >
                  <UIcon
                    :name="
                      selectedView.architectUnlocked ? 'i-ph-sparkle-fill' : 'i-ph-lock-simple-bold'
                    "
                    class="h-3.5 w-3.5"
                    :class="selectedView.architectUnlocked ? 'text-amber-300' : 'text-stone-500'"
                  />
                  <span
                    :class="selectedView.architectUnlocked ? 'text-amber-200' : 'text-stone-400'"
                  >
                    {{
                      selectedView.architectUnlocked
                        ? localize(selectedView.entry.architectTitle)
                        : t("codex.architectLockedTitle")
                    }}
                  </span>
                </div>
                <p class="text-xs leading-relaxed">
                  {{
                    selectedView.architectUnlocked
                      ? localize(selectedView.entry.architectNote)
                      : t("codex.architectLockedHint")
                  }}
                </p>
              </div>
            </div>

            <div v-else class="flex flex-col items-center justify-center py-10 text-center gap-2">
              <UIcon name="i-ph-lock-simple-bold" class="h-8 w-8 text-stone-600" />
              <p class="text-xs font-mono text-stone-400">
                {{ t("codex.lockedDesc") }}
              </p>
            </div>
          </div>
        </div>
      </div>
    </template>
  </UModal>
</template>
