<script setup lang="ts">
import type { CodeLanguage } from "#shared/engine/codegen";
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import { generateCode } from "#shared/engine/codegen";
import { useSafeI18n } from "~/composables/useLocalize";
import { useOverlayStack } from "~/composables/useOverlayStack";
import { useGameStore } from "~/stores/game";

type DrawerTab = "pseudo" | "python" | "javascript";

const props = defineProps<{
  open: boolean;
}>();

const emit = defineEmits<{
  (e: "close"): void;
}>();

const FR_FALLBACK: Record<string, string> = {
  "codeDrawer.title": "Code généré",
  "codeDrawer.pseudo": "Pseudo-code",
  "codeDrawer.python": "Python",
  "codeDrawer.javascript": "JavaScript",
  "codeDrawer.copy": "Copier",
  "codeDrawer.copied": "Copié !",
  "codeDrawer.copiedToast": "Code copié dans le presse-papiers !",
  "victory.close": "Fermer",
};

function safeUseToast() {
  if (typeof useToast === "function") {
    try {
      return useToast();
    } catch {
      // Fallback when called outside Nuxt UI context
    }
  }
  return {
    add: (_payload: Record<string, unknown>) => {},
  };
}

const store = useGameStore();
const { t, locale } = useSafeI18n(FR_FALLBACK);
const overlayStack = useOverlayStack();
const toast = safeUseToast();

const activeTab = ref<DrawerTab>("pseudo");
const copied = ref(false);
let copyTimer: ReturnType<typeof setTimeout> | null = null;

const lineRefs = ref<Record<number, HTMLElement | null>>({});

function setLineRef(lineNumber: number, el: unknown): void {
  if (el instanceof HTMLElement) {
    lineRefs.value[lineNumber] = el;
  } else {
    delete lineRefs.value[lineNumber];
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      overlayStack.push("live-code-drawer", () => emit("close"));
    } else {
      overlayStack.pop("live-code-drawer");
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  overlayStack.pop("live-code-drawer");
  if (copyTimer) {
    clearTimeout(copyTimer);
    copyTimer = null;
  }
});

const selectedLanguage = computed<CodeLanguage>(() => {
  if (activeTab.value === "pseudo") {
    return locale.value.startsWith("en") ? "pseudo-en" : "pseudo-fr";
  }
  return activeTab.value;
});

const tabs = computed<{ id: DrawerTab; label: string }[]>(() => [
  {
    id: "pseudo",
    label: t("codeDrawer.pseudo"),
  },
  {
    id: "python",
    label: t("codeDrawer.python"),
  },
  {
    id: "javascript",
    label: t("codeDrawer.javascript"),
  },
]);

const generated = computed(() => generateCode(store.program, store.proc1, selectedLanguage.value));

function isActiveLine(blockId: string | null): boolean {
  return Boolean(blockId && store.activeBlockId && blockId === store.activeBlockId);
}

watch(
  [() => store.activeBlockId, () => props.open, selectedLanguage],
  async ([activeId, isOpen]) => {
    if (!isOpen || !activeId) {
      return;
    }
    await nextTick();
    const match = generated.value.lines.find((line) => line.blockId === activeId);
    if (!match) {
      return;
    }
    const el = lineRefs.value[match.lineNumber];
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  },
);

async function handleCopy(): Promise<void> {
  try {
    await navigator.clipboard?.writeText(generated.value.code);
    copied.value = true;
    toast.add({
      title: t("codeDrawer.copied"),
      description: t("codeDrawer.copiedToast"),
      color: "success",
      icon: "i-ph-check-circle-bold",
    });
    if (copyTimer) {
      clearTimeout(copyTimer);
    }
    copyTimer = setTimeout(() => {
      copied.value = false;
      copyTimer = null;
    }, 2000);
  } catch {
    // Clipboard access can fail in restricted contexts
  }
}
</script>

<template>
  <Transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="translate-x-full opacity-0"
    enter-to-class="translate-x-0 opacity-100"
    leave-active-class="transition duration-150 ease-out"
    leave-from-class="translate-x-0 opacity-100"
    leave-to-class="translate-x-full opacity-0"
  >
    <aside
      v-if="open"
      role="region"
      :aria-label="t('codeDrawer.title')"
      class="w-full lg:w-[360px] xl:w-[400px] shrink-0 border-t-2 lg:border-t-0 lg:border-l-2 border-[#252E4C] bg-[#0E111B]/95 flex flex-col min-h-0 max-h-[45vh] lg:max-h-full z-20"
    >
      <!-- Header -->
      <div
        class="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b-2 border-[#252E4C] bg-[#141928]/95"
      >
        <div class="flex items-center gap-2">
          <UIcon name="i-ph-code-bold" class="w-4 h-4 text-mint-300" />
          <h2 class="text-xs font-display font-bold uppercase tracking-wider text-stone-100">
            {{ t("codeDrawer.title") }}
          </h2>
        </div>

        <div class="flex items-center gap-1.5">
          <UButton
            :icon="copied ? 'i-ph-check-bold' : 'i-ph-copy-bold'"
            size="xs"
            variant="outline"
            color="neutral"
            data-testid="copy-code-btn"
            class="rounded-md border border-[#3E4C6E] bg-[#0E111B] text-stone-200 hover:border-[var(--world-accent,#8ce5c6)] font-mono text-[11px] cursor-pointer max-sm:min-h-11 max-sm:px-3"
            @click="handleCopy"
          >
            {{ copied ? t("codeDrawer.copied") : t("codeDrawer.copy") }}
          </UButton>

          <button
            type="button"
            :aria-label="t('victory.close')"
            data-testid="close-code-drawer-btn"
            class="p-1 rounded-md border border-[#252E4C] bg-[#0E111B] text-stone-400 hover:text-stone-100 hover:border-mint-300/50 transition-colors cursor-pointer max-sm:min-h-11 max-sm:min-w-11"
            @click="emit('close')"
          >
            <UIcon name="i-ph-x-bold" class="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <!-- Language Selector Tabs -->
      <div
        class="flex items-center gap-1 px-3 py-2 border-b border-[#252E4C] bg-[#141928]/60"
        role="tablist"
      >
        <button
          v-for="tab in tabs"
          :key="tab.id"
          type="button"
          role="tab"
          :aria-selected="activeTab === tab.id"
          :data-lang-tab="tab.id"
          class="px-2.5 py-1 rounded-md text-[11px] font-mono font-bold transition-colors duration-150 cursor-pointer"
          :class="
            activeTab === tab.id
              ? 'bg-mint-300/15 text-mint-300 border border-mint-300/50'
              : 'text-stone-400 hover:text-stone-200 border border-transparent'
          "
          @click="activeTab = tab.id"
        >
          {{ tab.label }}
        </button>
      </div>

      <!-- Code Lines -->
      <div class="flex-1 overflow-y-auto p-3 font-mono text-xs leading-6 custom-scrollbar">
        <div class="flex flex-col">
          <div
            v-for="line in generated.lines"
            :key="line.lineNumber"
            :ref="(el) => setLineRef(line.lineNumber, el)"
            :data-line-number="line.lineNumber"
            :data-active="isActiveLine(line.blockId) ? 'true' : 'false'"
            class="flex items-start gap-3 px-2 py-0.5 rounded-r transition-colors border-l-2"
            :class="
              isActiveLine(line.blockId)
                ? 'border-mint-300 bg-mint-300/12 text-mint-100 shadow-[inset_0_0_14px_rgba(140,229,198,0.14)]'
                : 'border-transparent text-stone-200 hover:bg-[#181D2E]/60'
            "
          >
            <span
              class="w-6 shrink-0 text-right select-none text-[11px] text-stone-500 tabular-nums"
            >
              {{ line.lineNumber }}
            </span>
            <pre class="whitespace-pre font-mono flex-1 overflow-x-auto">{{
              line.text || " "
            }}</pre>
          </div>
        </div>
      </div>
    </aside>
  </Transition>
</template>
