<script setup lang="ts">
import type { BlackBoxMode, Level, OracleCase } from "#shared/schemas/level.zod";
import type { ProbeObservation } from "~/composables/game/useGhostReplay";
import { getDdaPolicy } from "#shared/engine/dda";
import { computed, shallowRef, watch } from "vue";
import { useLocalize, useSafeI18n } from "~/composables/useLocalize";

const props = defineProps<{
  level: Level;
  consecutiveFails: number;
  isGhostPlaying: boolean;
  isPreviewActive: boolean;
  ghostActiveEchoId: string | null;
  observations: readonly ProbeObservation[];
  canProbe: boolean;
}>();

const emit = defineEmits<{
  (e: "play-echo", echoId: string | undefined): void;
  (e: "preview-echo", echoId: string | undefined): void;
  (e: "probe", echoId: string | undefined): void;
}>();

const { t } = useSafeI18n({
  "blackBox.hiddenEcho": "+{count} caché",
  "blackBox.ruleHidden":
    "Règle masquée — observez le Bot Fantôme (Écho A/B), puis Sondez librement avant de valider.",
  "blackBox.target": "Cible",
  "blackBox.probe": "Sonder",
  "blackBox.modes.reverse_replay": "Replay Inversé",
  "blackBox.modes.veiled_sanctum": "Sanctuaire Voilé",
  "blackBox.modes.echo_probe": "Écho Sondeur",
});
const { localize } = useLocalize();

const blackBox = computed(() => props.level.blackBox);
const ddaPolicy = computed(() => getDdaPolicy(props.level));

const visibleEchoes = computed<OracleCase[]>(() => {
  const all = props.level.oracleCases ?? [];
  const ids = blackBox.value?.visibleEchoIds ?? [];
  if (ids.length === 0) return all.slice(0, 2);
  return all.filter((oc) => ids.includes(oc.id));
});

const selectedEchoId = shallowRef<string | undefined>(visibleEchoes.value[0]?.id);

watch(
  () => props.level.code,
  () => {
    selectedEchoId.value = visibleEchoes.value[0]?.id;
  },
);

const MODE_ICONS: Record<BlackBoxMode, string> = {
  reverse_replay: "i-ph-ghost-bold",
  veiled_sanctum: "i-ph-eye-slash-bold",
  echo_probe: "i-ph-broadcast-bold",
};

const modeMeta = computed(() => {
  const mode = blackBox.value?.mode ?? "reverse_replay";
  return {
    label: t(`blackBox.modes.${mode}`),
    icon: MODE_ICONS[mode],
  };
});

const isDescriptionUnveiled = computed(() => {
  if (!blackBox.value?.hideDescription) return true;
  const threshold = ddaPolicy.value.unveilDescriptionThreshold;
  return threshold !== null && props.consecutiveFails >= threshold;
});

const activeHint = computed<string | null>(() => {
  if (props.consecutiveFails < ddaPolicy.value.revealHintThreshold) return null;
  const hints = props.level.hints ?? [];
  if (hints.length === 0) return null;
  const idx = Math.min(
    hints.length - 1,
    props.consecutiveFails - ddaPolicy.value.revealHintThreshold,
  );
  return hints[idx] ? localize(hints[idx]) : null;
});

const hiddenEchoCount = computed(() => {
  const total = props.level.oracleCases?.length ?? 0;
  return Math.max(0, total - visibleEchoes.value.length);
});

const latestObservations = computed(() => props.observations.slice(-3).reverse());
</script>

<template>
  <div
    v-if="blackBox"
    data-testid="black-box-bar"
    class="w-full rounded-xl bg-[#141928]/95 border border-violet-400/35 px-3 py-2 space-y-2 backdrop-blur-md shadow-lg"
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <!-- Mode Badge -->
      <div class="flex items-center gap-1.5 min-w-0">
        <UIcon :name="modeMeta.icon" class="w-4 h-4 text-violet-300 shrink-0" />
        <span
          class="text-[10px] font-display font-bold uppercase tracking-[0.16em] text-violet-200"
        >
          {{ modeMeta.label }}
        </span>
        <span
          v-if="hiddenEchoCount > 0"
          class="px-1.5 py-0.5 rounded bg-[#0E111B] border border-[#252E4C] text-[9px] font-mono text-stone-400"
        >
          {{ t("blackBox.hiddenEcho", { count: hiddenEchoCount }) }}
        </span>
      </div>

      <!-- Echo Controls & Free Probe Button -->
      <div class="flex flex-wrap items-center gap-1.5">
        <button
          v-for="echo in visibleEchoes"
          :key="echo.id"
          type="button"
          :data-testid="`ghost-echo-btn-${echo.id}`"
          class="flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-mono font-bold border transition-colors cursor-pointer"
          :class="
            ghostActiveEchoId === echo.id && isGhostPlaying
              ? 'bg-violet-400/25 border-violet-300 text-violet-100'
              : selectedEchoId === echo.id
                ? 'bg-[#252E4C] border-violet-400/60 text-stone-100'
                : 'bg-[#0E111B] border-[#252E4C] text-stone-300 hover:border-violet-400/40'
          "
          @click="
            selectedEchoId = echo.id;
            emit('play-echo', echo.id);
          "
        >
          <UIcon name="i-ph-play-fill" class="w-2.5 h-2.5 text-violet-300" />
          <span>{{ localize(echo.label).replace(/ \(.*\)$/, "") }}</span>
        </button>

        <button
          v-if="blackBox.showTargetPreview && visibleEchoes.length > 0"
          type="button"
          data-testid="ghost-preview-btn"
          class="flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-mono font-bold border transition-colors cursor-pointer"
          :class="
            isPreviewActive
              ? 'bg-sky-400/20 border-sky-300 text-sky-100'
              : 'bg-[#0E111B] border-[#252E4C] text-stone-300 hover:border-sky-400/50'
          "
          @click="emit('preview-echo', selectedEchoId)"
        >
          <UIcon name="i-ph-eye-bold" class="w-3 h-3" />
          <span>{{ t("blackBox.target") }}</span>
        </button>

        <button
          type="button"
          data-testid="black-box-probe-btn"
          :disabled="!canProbe"
          class="flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-display font-bold uppercase tracking-wider border border-mint-300/60 bg-mint-300/15 text-mint-200 hover:bg-mint-300/25 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
          @click="emit('probe', selectedEchoId)"
        >
          <UIcon name="i-ph-radar-bold" class="w-3 h-3" />
          <span>{{ t("blackBox.probe") }}</span>
        </button>
      </div>
    </div>

    <!-- Objective (veiled until 4 fails) & Progressive Hint (at 3 fails) -->
    <div v-if="isDescriptionUnveiled || activeHint" class="space-y-1 text-[11px] leading-snug">
      <p v-if="isDescriptionUnveiled" class="text-stone-200">
        {{ localize(level.description) }}
      </p>
      <p
        v-if="activeHint"
        data-testid="black-box-hint"
        class="text-amber-200 font-medium border-l-2 border-amber-300 pl-2"
      >
        {{ activeHint }}
      </p>
    </div>
    <p v-else class="text-[10px] font-mono text-stone-400">
      {{ t("blackBox.ruleHidden") }}
    </p>

    <!-- Compact Observation Log -->
    <div v-if="latestObservations.length > 0" class="flex flex-wrap items-center gap-1.5 pt-0.5">
      <span
        v-for="obs in latestObservations"
        :key="obs.id"
        class="px-2 py-0.5 rounded bg-[#0E111B] border border-[#252E4C] text-[10px] font-mono text-stone-300"
      >
        #{{ obs.id }} {{ obs.echoLabel }} · [A]={{ obs.varA }}
        <template v-if="obs.words.length > 0"> · {{ obs.words.join("/") }}</template>
        ·
        <span :class="obs.status === 'WIN' ? 'text-mint-300' : 'text-amber-300'">
          {{ obs.status }}
        </span>
      </span>
    </div>
  </div>
</template>
