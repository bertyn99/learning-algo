<script setup lang="ts">
import type { NearMissHint } from "#shared/engine/nearMiss";
import type { ScoreEvaluation } from "#shared/engine/scoring";
import type { Level } from "#shared/schemas/level.zod";
import { computed, onBeforeUnmount, watch } from "vue";
import { useLocalize, useSafeI18n } from "~/composables/useLocalize";
import { useOverlayStack } from "~/composables/useOverlayStack";
import ProficiencySeal from "./ProficiencySeal.vue";

const props = withDefaults(
  defineProps<{
    open: boolean;
    level?: Level;
    evaluation?: ScoreEvaluation | null;
    elapsedSec?: number;
    hasNextLevel?: boolean;
    nearMissHint?: NearMissHint | null;
  }>(),
  {
    level: undefined,
    evaluation: null,
    elapsedSec: undefined,
    hasNextLevel: false,
    nearMissHint: null,
  },
);

const emit = defineEmits<{
  (e: "close"): void;
  (e: "next"): void;
  (e: "trail"): void;
  (e: "replay"): void;
  (e: "inspect-trace"): void;
}>();

const FR_FALLBACK: Record<string, string> = {
  "victory.title": "Niveau terminé !",
  "victory.subtitle": "Toutes les balises du sanctuaire sont allumées.",
  "victory.stars": "Étoiles",
  "victory.rank": "Rang",
  "victory.scoreTotal": "Score total",
  "victory.baseScore": "Score de base",
  "victory.blocksBonus": "Bonus blocs",
  "victory.stepsBonus": "Bonus étapes",
  "victory.timeBonus": "Bonus temps",
  "victory.sealEarned": "Sceau obtenu",
  "victory.sealLocked": "Sceau verrouillé",
  "victory.sealRequirement": "Condition du sceau",
  "victory.nextLevel": "Niveau suivant",
  "victory.backToTrail": "Sentier des Sanctuaires",
  "victory.replay": "Rejouer",
  "victory.inspectTrace": "Inspecter la trace",
  "victory.close": "Fermer",
  "controls.elapsedTime": "Temps",
  "nearMiss.winCommandsOne": "Résolu ! Plus que {delta} bloc pour le sceau {seal}",
  "nearMiss.winCommandsMany": "Résolu ! Plus que {delta} blocs pour le sceau {seal}",
  "nearMiss.winSteps": "Résolu ! Plus que {delta} étapes pour le sceau {seal}",
  "nearMiss.winOptional": "{lit}/{total} balises bonus allumées",
};

const { t, locale } = useSafeI18n(FR_FALLBACK);
const { localize } = useLocalize();
const overlayStack = useOverlayStack();

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      overlayStack.push("victory-slab", () => emit("close"));
    } else {
      overlayStack.pop("victory-slab");
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  overlayStack.pop("victory-slab");
});

const levelTitle = computed(() => localize(props.level?.title));

const earnedStars = computed(() => props.evaluation?.stars ?? 0);

const rankBadgeClass = computed(() => {
  switch (props.evaluation?.rank) {
    case "S":
      return "bg-amber-400/15 border-amber-300/60 text-amber-300 shadow-[0_0_18px_rgba(252,211,77,0.28)]";
    case "A":
      return "bg-mint-300/15 border-mint-300/60 text-mint-300 shadow-[0_0_18px_rgba(140,229,198,0.25)]";
    case "B":
      return "bg-violet-400/15 border-violet-300/50 text-violet-300";
    default:
      return "bg-[#0E111B] border-[#3E4C6E] text-stone-300";
  }
});

const sealRule = computed(() => props.level?.sealRules?.[0]);
const earnedSeal = computed(() => props.evaluation?.earnedSeal);
const earnedRunicSeals = computed(() => props.evaluation?.runicSeals ?? []);
const hasPrimarySeal = computed(
  () =>
    Boolean(earnedSeal.value) ||
    (sealRule.value !== undefined && earnedRunicSeals.value.includes(sealRule.value.kind)),
);
const sealTooltip = computed(() => localize(sealRule.value?.tooltip));

const sealRequirementText = computed(() => {
  const rule = sealRule.value;
  if (!rule) {
    return "";
  }

  const isEn = locale.value.startsWith("en");
  const parts: string[] = [];
  if (rule.maxCommands !== undefined) {
    parts.push(isEn ? `≤ ${rule.maxCommands} blocks` : `≤ ${rule.maxCommands} blocs`);
  }
  if (rule.maxSteps !== undefined) {
    parts.push(isEn ? `≤ ${rule.maxSteps} steps` : `≤ ${rule.maxSteps} étapes`);
  }
  if (rule.requireAllOptionalLamps) {
    parts.push(isEn ? "All bonus beacons" : "Toutes les balises bonus");
  }
  return parts.join(" · ");
});
const formattedElapsed = computed<string>(() => {
  if (props.elapsedSec === undefined) {
    return "";
  }
  const mins = Math.floor(props.elapsedSec / 60);
  const secs = props.elapsedSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
});

const nearMissWinText = computed<string>(() => {
  const hint = props.nearMissHint;
  if (!hint) {
    return "";
  }
  switch (hint.kind) {
    case "win_near_seal_commands": {
      const key = hint.delta === 1 ? "nearMiss.winCommandsOne" : "nearMiss.winCommandsMany";
      return t(key, { delta: hint.delta, seal: hint.sealKind });
    }
    case "win_near_seal_steps":
      return t("nearMiss.winSteps", { delta: hint.delta, seal: hint.sealKind });
    case "win_optional_beacons":
      return t("nearMiss.winOptional", { lit: hint.lit, total: hint.total });
    default:
      return "";
  }
});

function handleInspectTrace(): void {
  // Parent contract uses kebab-case 'inspect-trace'
  // eslint-disable-next-line vue/custom-event-name-casing
  emit("inspect-trace");
}
</script>

<template>
  <Transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="opacity-0"
    enter-to-class="opacity-100"
    leave-active-class="transition duration-150 ease-out"
    leave-from-class="opacity-100"
    leave-to-class="opacity-0"
  >
    <div
      v-if="open"
      role="dialog"
      aria-modal="true"
      :aria-label="t('victory.title')"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#07090F]/80 backdrop-blur-sm"
      @click.self="emit('close')"
    >
      <div
        class="relative w-full max-w-lg rounded-lg bg-[#141928] border-2 border-[#252E4C] shadow-[0_24px_60px_-12px_rgba(4,6,12,0.95)] p-5 sm:p-6 text-stone-100 overflow-hidden"
      >
        <!-- Carved Corner Brackets -->
        <div
          class="absolute top-3 left-3 w-4 h-4 border-t-2 border-l-2 border-mint-300/45 rounded-tl pointer-events-none"
        />
        <div
          class="absolute top-3 right-3 w-4 h-4 border-t-2 border-r-2 border-mint-300/45 rounded-tr pointer-events-none"
        />
        <div
          class="absolute bottom-3 left-3 w-4 h-4 border-b-2 border-l-2 border-mint-300/45 rounded-bl pointer-events-none"
        />
        <div
          class="absolute bottom-3 right-3 w-4 h-4 border-b-2 border-r-2 border-mint-300/45 rounded-br pointer-events-none"
        />

        <!-- Header -->
        <div class="flex items-start justify-between gap-3 mb-4">
          <div>
            <div class="flex items-center gap-2 mb-1">
              <UIcon name="i-ph-trophy-bold" class="w-5 h-5 text-mint-300" />
              <h2
                class="text-lg sm:text-xl font-display font-bold uppercase tracking-wider text-mint-300"
              >
                {{ t("victory.title") }}
              </h2>
            </div>
            <p class="text-xs text-stone-300">
              {{ levelTitle || t("victory.subtitle") }}
            </p>
          </div>

          <button
            type="button"
            :aria-label="t('victory.close')"
            class="p-1.5 rounded-md border border-[#252E4C] bg-[#0E111B] text-stone-400 hover:text-stone-100 hover:border-[var(--world-accent,#8ce5c6)] transition-colors cursor-pointer max-sm:min-h-11 max-sm:min-w-11"
            @click="emit('close')"
          >
            <UIcon name="i-ph-x-bold" class="w-4 h-4" />
          </button>
        </div>

        <!-- Stars & Rank Medallion Row -->
        <div
          class="flex items-center justify-between gap-4 p-3.5 rounded-lg bg-[#0E111B] border-2 border-[#252E4C] mb-4"
        >
          <div
            class="flex items-center gap-2.5"
            :aria-label="`${t('victory.stars')}: ${earnedStars} / 3`"
          >
            <div
              v-for="star in 3"
              :key="star"
              :data-star-earned="star <= earnedStars ? 'true' : 'false'"
              class="w-10 h-10 rounded-full border flex items-center justify-center transition-colors duration-150"
              :class="
                star <= earnedStars
                  ? 'bg-amber-400/15 border-amber-300/70 text-amber-300 shadow-[0_0_16px_rgba(252,211,77,0.35)]'
                  : 'bg-[#141928] border-[#252E4C] text-stone-600'
              "
            >
              <UIcon
                :name="star <= earnedStars ? 'i-ph-star-fill' : 'i-ph-star-bold'"
                class="w-5 h-5"
              />
            </div>
          </div>

          <div
            v-if="evaluation"
            class="flex items-center gap-2 px-3 py-1.5 rounded-xl border font-display font-bold"
            :class="rankBadgeClass"
          >
            <span class="text-[10px] uppercase tracking-widest opacity-80">{{
              t("victory.rank")
            }}</span>
            <span class="text-xl font-mono tabular-nums" data-testid="victory-rank">{{
              evaluation.rank
            }}</span>
          </div>
        </div>

        <!-- Composite Score Breakdown -->
        <div
          v-if="evaluation"
          class="p-3.5 rounded-xl bg-[#181D2E]/85 border border-[#252E4C] mb-4"
        >
          <div class="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
            <div class="flex items-center justify-between text-stone-300">
              <span>{{ t("victory.baseScore") }}</span>
              <span class="font-mono font-bold tabular-nums text-stone-100">{{
                evaluation.breakdown.base
              }}</span>
            </div>
            <div class="flex items-center justify-between text-stone-300">
              <span>{{ t("victory.blocksBonus") }}</span>
              <span class="font-mono font-bold tabular-nums text-mint-300"
                >+{{ evaluation.breakdown.blocksBonus }}</span
              >
            </div>
            <div class="flex items-center justify-between text-stone-300">
              <span>{{ t("victory.stepsBonus") }}</span>
              <span class="font-mono font-bold tabular-nums text-mint-300"
                >+{{ evaluation.breakdown.stepsBonus }}</span
              >
            </div>
            <div class="flex items-center justify-between text-stone-300">
              <span>{{ t("victory.timeBonus") }}</span>
              <span class="font-mono font-bold tabular-nums text-mint-300"
                >+{{ evaluation.breakdown.timeBonus }}</span
              >
            </div>
          </div>

          <div class="mt-3 pt-2.5 border-t border-[#252E4C] flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="text-xs font-display font-bold uppercase tracking-wider text-stone-200">
                {{ t("victory.scoreTotal") }}
              </span>
              <span
                v-if="elapsedSec !== undefined"
                class="text-[11px] font-mono tabular-nums text-stone-400"
              >
                ({{ t("controls.elapsedTime") }}: {{ formattedElapsed }})
              </span>
            </div>
            <span
              data-testid="victory-total-score"
              class="text-xl font-mono font-bold tabular-nums text-amber-300"
            >
              {{ evaluation.totalScore }}
            </span>
          </div>
        </div>

        <!-- Curated Runic & Big-O Seal Section -->
        <div
          v-if="sealRule"
          class="p-3.5 rounded-xl border mb-5 transition-colors duration-150"
          :class="
            hasPrimarySeal
              ? 'bg-mint-300/10 border-mint-300/50 shadow-[0_0_20px_rgba(140,229,198,0.12)]'
              : 'bg-[#0E111B]/80 border-[#252E4C]'
          "
        >
          <div class="flex items-center justify-between gap-3 mb-1.5">
            <div class="flex items-center gap-2.5">
              <ProficiencySeal
                v-if="sealRule.bigOBadge"
                :seal="sealRule.bigOBadge"
                :locked="!earnedSeal"
                size="md"
              />
              <span
                class="text-xs font-display font-bold uppercase tracking-wider"
                :class="hasPrimarySeal ? 'text-mint-300' : 'text-stone-300'"
              >
                {{ hasPrimarySeal ? t("victory.sealEarned") : t("victory.sealLocked") }}
              </span>
            </div>

            <span
              data-testid="victory-seal-badge"
              class="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold border tabular-nums uppercase"
              :class="
                hasPrimarySeal
                  ? 'bg-mint-300/20 border-mint-300 text-mint-200 shadow-[0_0_12px_rgba(140,229,198,0.3)]'
                  : 'bg-[#141928] border-[#3E4C6E] text-stone-400'
              "
            >
              {{ sealRule.bigOBadge ?? sealRule.kind }}
            </span>
          </div>

          <p v-if="sealTooltip" class="text-xs text-stone-300 leading-snug">
            {{ sealTooltip }}
          </p>

          <p
            v-if="!hasPrimarySeal && sealRequirementText"
            class="mt-1.5 text-[11px] font-mono text-stone-400"
          >
            {{ t("victory.sealRequirement") }}: {{ sealRequirementText }}
          </p>
        </div>

        <p
          v-if="nearMissWinText"
          data-testid="victory-near-miss-hint"
          class="mb-4 px-2.5 py-1.5 rounded-md bg-amber-400/10 border border-amber-300/35 text-[11px] font-mono font-semibold text-amber-200"
        >
          {{ nearMissWinText }}
        </p>

        <!-- Action Buttons -->
        <div class="flex flex-wrap items-center justify-end gap-2">
          <UButton
            icon="i-ph-magnifying-glass-bold"
            variant="outline"
            color="neutral"
            size="md"
            class="border-[#3E4C6E] bg-[#0E111B] text-stone-200 hover:border-violet-400 font-display font-bold uppercase tracking-wider text-xs cursor-pointer max-sm:min-h-11"
            @click="handleInspectTrace"
          >
            {{ t("victory.inspectTrace") }}
          </UButton>

          <UButton
            icon="i-ph-arrow-clockwise-bold"
            variant="outline"
            color="neutral"
            size="md"
            class="border-[#3E4C6E] bg-[#0E111B] text-stone-200 hover:border-mint-300 font-display font-bold uppercase tracking-wider text-xs cursor-pointer max-sm:min-h-11"
            @click="emit('replay')"
          >
            {{ t("victory.replay") }}
          </UButton>

          <UButton
            v-if="hasNextLevel"
            icon="i-ph-arrow-right-bold"
            variant="solid"
            color="primary"
            size="md"
            class="bg-mint-300 hover:bg-mint-200 text-[#0E111B] font-display font-bold uppercase tracking-wider text-xs cursor-pointer max-sm:min-h-11"
            @click="emit('next')"
          >
            {{ t("victory.nextLevel") }}
          </UButton>

          <UButton
            v-else
            icon="i-ph-map-trifold-bold"
            variant="solid"
            color="primary"
            size="md"
            data-testid="victory-back-to-trail"
            class="bg-mint-300 hover:bg-mint-200 text-[#0E111B] font-display font-bold uppercase tracking-wider text-xs cursor-pointer max-sm:min-h-11"
            @click="emit('trail')"
          >
            {{ t("victory.backToTrail") }}
          </UButton>
        </div>
      </div>
    </div>
  </Transition>
</template>
