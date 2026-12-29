<script setup lang="ts">
import type { MotionPreference, TextScalePreference } from "~/composables/usePreferences";
import { computed, onBeforeUnmount, onMounted, shallowRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useAudioSettings } from "~/composables/useAudioSettings";
import { useOverlayStack } from "~/composables/useOverlayStack";
import { usePreferences } from "~/composables/usePreferences";

const props = withDefaults(
  defineProps<{
    compact?: boolean;
    variant?: "glass" | "stone";
  }>(),
  {
    compact: false,
    variant: "stone",
  },
);

const { locale, setLocale, t } = useI18n();
const audio = useAudioSettings();
const prefs = usePreferences();
const overlayStack = useOverlayStack();

const isOpen = shallowRef(false);

watch(isOpen, (open) => {
  if (open) {
    overlayStack.push(
      "settings-modal",
      () => {
        isOpen.value = false;
      },
      { tier: "modal", managedByReka: true },
    );
  } else {
    overlayStack.pop("settings-modal");
  }
});

onBeforeUnmount(() => {
  overlayStack.pop("settings-modal");
});

onMounted(() => {
  audio.init();
  prefs.init();
});

const sfxPercent = computed(() => Math.round(audio.sfxVolume.value * 100));
const musicPercent = computed(() => Math.round(audio.musicVolume.value * 100));
const voicePercent = computed(() => Math.round(audio.voiceVolume.value * 100));

const motionOptions = computed<Array<{ value: MotionPreference; label: string }>>(() => [
  { value: "system", label: t("settings.motionSystem") },
  { value: "reduced", label: t("settings.motionReduced") },
  { value: "full", label: t("settings.motionFull") },
]);

const scaleOptions: readonly TextScalePreference[] = ["100", "115"];

function onSliderInput(event: Event, setter: (v: number) => void): void {
  const target = event.target as HTMLInputElement;
  const pct = Number(target.value);
  if (Number.isFinite(pct)) {
    setter(pct / 100);
  }
}
</script>

<template>
  <UModal
    v-model:open="isOpen"
    :title="t('settings.title')"
    :ui="{
      content:
        'max-w-md rounded-xl border-2 border-[#2C3757] bg-[#141928]/98 text-stone-100 shadow-2xl backdrop-blur-xl',
      header: 'border-b border-[#252E4C]',
      body: 'space-y-5 p-5',
    }"
  >
    <UButton
      data-testid="settings-open-btn"
      icon="i-ph-gear-six-bold"
      :variant="props.variant === 'glass' ? 'ghost' : 'outline'"
      color="neutral"
      :size="props.compact ? 'xs' : 'sm'"
      :aria-label="t('settings.buttonLabel')"
      :title="t('settings.buttonLabel')"
      class="justify-center cursor-pointer shrink-0 tap-target-expand"
      :class="
        props.variant === 'glass'
          ? 'w-9 h-9 rounded-full bg-white/5 text-stone-100 ring-1 ring-white/15 hover:bg-white/10 hover:ring-mint-300/40 active:bg-white/5 p-0'
          : 'rounded-md border border-[#3E4C6E] bg-[#0E111B]/90 text-stone-200 hover:border-mint-300/60 hover:text-mint-200'
      "
    />

    <template #body>
      <!-- Audio Buses -->
      <section class="space-y-3">
        <h3 class="font-mono text-[11px] font-bold uppercase tracking-widest text-mint-300">
          {{ t("settings.audioSection") }}
        </h3>

        <label class="block space-y-1">
          <div class="flex items-center justify-between text-xs text-stone-200">
            <span>{{ t("settings.sfx") }}</span>
            <span class="font-mono text-stone-400">{{ sfxPercent }}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            :value="sfxPercent"
            class="w-full accent-mint-300 cursor-pointer"
            @input="onSliderInput($event, audio.setSfxVolume)"
          />
        </label>

        <label class="block space-y-1">
          <div class="flex items-center justify-between text-xs text-stone-200">
            <span>{{ t("settings.music") }}</span>
            <span class="font-mono text-stone-400">{{ musicPercent }}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            :value="musicPercent"
            class="w-full accent-mint-300 cursor-pointer"
            @input="onSliderInput($event, audio.setMusicVolume)"
          />
        </label>

        <label class="block space-y-1">
          <div class="flex items-center justify-between text-xs text-stone-200">
            <span>{{ t("settings.voice") }}</span>
            <span class="font-mono text-stone-400">{{ voicePercent }}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            :value="voicePercent"
            class="w-full accent-mint-300 cursor-pointer"
            @input="onSliderInput($event, audio.setVoiceVolume)"
          />
        </label>
      </section>

      <!-- Accessibility & Display -->
      <section class="space-y-3.5 border-t border-[#252E4C] pt-4">
        <h3 class="font-mono text-[11px] font-bold uppercase tracking-widest text-mint-300">
          {{ t("settings.accessibilitySection") }}
        </h3>

        <div class="space-y-1.5">
          <span class="text-xs text-stone-200">{{ t("settings.motion") }}</span>
          <div class="grid grid-cols-3 gap-1.5">
            <button
              v-for="opt in motionOptions"
              :key="opt.value"
              type="button"
              :aria-pressed="prefs.motion.value === opt.value"
              class="rounded-md border px-2 py-1.5 text-xs font-mono font-bold transition-colors cursor-pointer"
              :class="
                prefs.motion.value === opt.value
                  ? 'border-mint-300 bg-mint-300/20 text-mint-200'
                  : 'border-[#252E4C] bg-[#0E111B] text-stone-400 hover:border-[#3E4C6E] hover:text-stone-200'
              "
              @click="prefs.setMotion(opt.value)"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>

        <div class="flex items-center justify-between gap-3">
          <div>
            <div class="text-xs text-stone-200">{{ t("settings.highContrast") }}</div>
            <div class="text-[11px] text-stone-400">{{ t("settings.highContrastDesc") }}</div>
          </div>
          <button
            type="button"
            role="switch"
            :aria-checked="prefs.highContrast.value"
            class="relative h-6 w-11 shrink-0 rounded-full border transition-colors cursor-pointer"
            :class="
              prefs.highContrast.value
                ? 'border-mint-300 bg-mint-300/30'
                : 'border-[#3E4C6E] bg-[#0E111B]'
            "
            @click="prefs.setHighContrast(!prefs.highContrast.value)"
          >
            <span
              class="absolute top-0.5 left-0.5 h-4 w-4 rounded-full transition-transform"
              :class="
                prefs.highContrast.value
                  ? 'translate-x-5 bg-mint-200'
                  : 'translate-x-0 bg-stone-500'
              "
            />
          </button>
        </div>

        <div class="flex items-center justify-between gap-3">
          <span class="text-xs text-stone-200">{{ t("settings.textScale") }}</span>
          <div class="flex items-center gap-1.5">
            <button
              v-for="scale in scaleOptions"
              :key="scale"
              type="button"
              :aria-pressed="prefs.textScale.value === scale"
              class="rounded-md border px-2.5 py-1 text-xs font-mono font-bold transition-colors cursor-pointer"
              :class="
                prefs.textScale.value === scale
                  ? 'border-mint-300 bg-mint-300/20 text-mint-200'
                  : 'border-[#252E4C] bg-[#0E111B] text-stone-400 hover:border-[#3E4C6E] hover:text-stone-200'
              "
              @click="prefs.setTextScale(scale)"
            >
              {{ scale }}%
            </button>
          </div>
        </div>

        <div class="flex items-center justify-between gap-3">
          <span class="text-xs text-stone-200">{{ t("settings.language") }}</span>
          <div class="flex items-center gap-1.5">
            <button
              type="button"
              :aria-pressed="locale.startsWith('fr')"
              class="rounded-md border px-2.5 py-1 text-xs font-mono font-bold transition-colors cursor-pointer"
              :class="
                locale.startsWith('fr')
                  ? 'border-mint-300 bg-mint-300/20 text-mint-200'
                  : 'border-[#252E4C] bg-[#0E111B] text-stone-400 hover:border-[#3E4C6E] hover:text-stone-200'
              "
              @click="setLocale('fr')"
            >
              FR
            </button>
            <button
              type="button"
              :aria-pressed="locale.startsWith('en')"
              class="rounded-md border px-2.5 py-1 text-xs font-mono font-bold transition-colors cursor-pointer"
              :class="
                locale.startsWith('en')
                  ? 'border-mint-300 bg-mint-300/20 text-mint-200'
                  : 'border-[#252E4C] bg-[#0E111B] text-stone-400 hover:border-[#3E4C6E] hover:text-stone-200'
              "
              @click="setLocale('en')"
            >
              EN
            </button>
          </div>
        </div>
      </section>
    </template>
  </UModal>
</template>
