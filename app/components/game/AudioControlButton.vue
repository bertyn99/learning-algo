<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useAudioSettings } from "~/composables/useAudioSettings";
import { useSafeI18n } from "~/composables/useLocalize";

const props = withDefaults(
  defineProps<{
    compact?: boolean;
  }>(),
  {
    compact: false,
  },
);

const FR_FALLBACK: Record<string, string> = {
  "audio.controlsLabel": "Contrôles audio",
  "audio.title": "Audio & Musique",
  "audio.masterMute": "Son principal",
  "audio.muted": "Muet",
  "audio.active": "Actif",
  "audio.volume": "Volume",
  "audio.ambient": "Ambiance du biome",
  "audio.ambientDesc": "Boucle sonore douce par monde",
};

const { t } = useSafeI18n(FR_FALLBACK);
const audio = useAudioSettings();

const isOpen = ref(false);

onMounted(() => {
  audio.init();
});

const volumePercent = computed<number>(() => Math.round(audio.volume.value * 100));

const iconName = computed<string>(() => {
  if (audio.muted.value || audio.volume.value === 0) {
    return "i-ph-speaker-slash-bold";
  }
  if (audio.volume.value < 0.45) {
    return "i-ph-speaker-low-bold";
  }
  return "i-ph-speaker-high-bold";
});

function handleVolumeInput(event: Event): void {
  const target = event.target as HTMLInputElement;
  const pct = Number(target.value);
  if (Number.isFinite(pct)) {
    audio.setVolume(pct / 100);
  }
}
</script>

<template>
  <UPopover
    v-model:open="isOpen"
    :content="{ align: 'end', sideOffset: 8 }"
    :ui="{
      content:
        'w-64 rounded-xl border border-[#2C3757] bg-[#141928]/98 p-3.5 text-stone-100 shadow-[0_18px_40px_-10px_rgba(0,0,0,0.75)] backdrop-blur-xl',
    }"
  >
    <UButton
      data-testid="audio-control-btn"
      :icon="iconName"
      variant="ghost"
      color="neutral"
      size="xs"
      :aria-label="t('audio.controlsLabel')"
      :aria-expanded="isOpen"
      :title="t('audio.controlsLabel')"
      class="relative justify-center rounded-full border cursor-pointer shrink-0 active:scale-[0.97] p-0"
      :class="[
        props.compact ? 'w-7 h-7 sm:w-8 sm:h-8 tap-target-expand' : 'w-9 h-9',
        audio.muted.value
          ? 'border-stone-600/60 bg-[#0E111B]/80 text-stone-400 hover:border-stone-400 hover:text-stone-200 hover:bg-[#0E111B]/80 active:bg-[#0E111B]/80'
          : 'border-[#3E4C6E] bg-[#0E111B]/80 text-mint-300 hover:border-mint-300 hover:text-mint-200 hover:bg-[#0E111B]/80 active:bg-[#0E111B]/80',
      ]"
      :ui="{ leadingIcon: props.compact ? 'w-3.5 h-3.5 sm:w-4 sm:h-4' : 'w-4 h-4' }"
    />

    <template #content>
      <div data-testid="audio-control-popover">
        <div
          class="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-[#252E4C]"
        >
          <div class="flex items-center gap-1.5">
            <UIcon name="i-ph-music-notes-simple-bold" class="w-4 h-4 text-mint-300" />
            <span class="font-display text-xs font-bold uppercase tracking-wider text-stone-100">
              {{ t("audio.title") }}
            </span>
          </div>
          <button
            type="button"
            data-testid="audio-mute-toggle"
            class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border transition-colors cursor-pointer"
            :class="
              audio.muted.value
                ? 'border-rose-400/50 bg-rose-500/15 text-rose-200'
                : 'border-mint-300/40 bg-mint-300/15 text-mint-200'
            "
            @click="audio.toggleMuted()"
          >
            {{ audio.muted.value ? t("audio.muted") : t("audio.active") }}
          </button>
        </div>

        <!-- Master Volume Slider -->
        <div class="mb-3">
          <div class="flex items-center justify-between text-[11px] font-mono text-stone-300 mb-1">
            <span>{{ t("audio.volume") }}</span>
            <span class="text-mint-300 font-bold">{{ volumePercent }}%</span>
          </div>
          <input
            type="range"
            data-testid="audio-volume-slider"
            min="0"
            max="100"
            step="5"
            :value="volumePercent"
            :aria-label="t('audio.volume')"
            class="w-full h-1.5 rounded-full appearance-none bg-[#252E4C] accent-[#8CE5C6] cursor-pointer"
            @input="handleVolumeInput"
          />
        </div>

        <!-- Biome Ambient Loop Toggle -->
        <button
          type="button"
          data-testid="audio-ambient-toggle"
          class="w-full flex items-center justify-between gap-2 p-2 rounded-lg border transition-colors cursor-pointer text-left"
          :class="
            audio.ambientEnabled.value && !audio.muted.value
              ? 'border-mint-300/35 bg-mint-300/10'
              : 'border-[#252E4C] bg-[#0E111B]/70 hover:border-[#3E4C6E]'
          "
          @click="audio.toggleAmbient()"
        >
          <div class="min-w-0">
            <div class="text-xs font-semibold text-stone-100 flex items-center gap-1.5">
              <UIcon name="i-ph-waves-bold" class="w-3.5 h-3.5 text-mint-300 shrink-0" />
              <span class="truncate">{{ t("audio.ambient") }}</span>
            </div>
            <p class="text-[10px] text-stone-400 truncate mt-0.5">
              {{ t("audio.ambientDesc") }}
            </p>
          </div>
          <span
            class="w-8 h-4.5 rounded-full p-0.5 transition-colors shrink-0 flex items-center"
            :class="
              audio.ambientEnabled.value ? 'bg-mint-300 justify-end' : 'bg-[#252E4C] justify-start'
            "
          >
            <span class="w-3.5 h-3.5 rounded-full bg-[#0B0E17] shadow" />
          </span>
        </button>
      </div>
    </template>
  </UPopover>
</template>
