<script setup lang="ts">
import type { NearMissHint } from "#shared/engine/nearMiss";
import type { ScoreEvaluation } from "#shared/engine/scoring";
import type { Level } from "#shared/schemas/level.zod";
import type { EpilogueRibbon } from "~/stores/narrative";
import type { CompletionAwards } from "~/stores/progress";
import { computed, onBeforeUnmount, shallowRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { getAchievementById } from "#shared/engine/achievements";
import { useGameAudio } from "~/composables/useGameAudio";
import { useLocalize } from "~/composables/useLocalize";
import { useOverlayStack } from "~/composables/useOverlayStack";
import { usePreferences } from "~/composables/usePreferences";
import ProficiencySeal from "./ProficiencySeal.vue";

const props = withDefaults(
  defineProps<{
    open: boolean;
    level?: Level;
    evaluation?: ScoreEvaluation | null;
    elapsedSec?: number;
    hasNextLevel?: boolean;
    nearMissHint?: NearMissHint | null;
    awards?: CompletionAwards | null;
    epilogue?: EpilogueRibbon | null;
    commandsUsed?: number;
    stepsUsed?: number;
  }>(),
  {
    level: undefined,
    evaluation: null,
    elapsedSec: undefined,
    hasNextLevel: false,
    nearMissHint: null,
    awards: null,
    epilogue: null,
    commandsUsed: undefined,
    stepsUsed: undefined,
  },
);

const emit = defineEmits<{
  (e: "close"): void;
  (e: "next"): void;
  (e: "trail"): void;
  (e: "replay"): void;
  (e: "inspect-trace"): void;
}>();

const { t, locale } = useI18n();
const { localize } = useLocalize();
const overlayStack = useOverlayStack();
const prefs = usePreferences();

const isSettled = shallowRef(true);
const displayedScore = shallowRef<number>(props.evaluation?.totalScore ?? 0);
let timers: ReturnType<typeof setTimeout>[] = [];
let rafId: number | null = null;
let keyListenerAttached = false;

function clearChoreography(): void {
  for (const id of timers) {
    clearTimeout(id);
  }
  timers = [];
  if (rafId !== null && typeof cancelAnimationFrame === "function") {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  if (keyListenerAttached && typeof window !== "undefined") {
    window.removeEventListener("keydown", onSpaceSkip);
    keyListenerAttached = false;
  }
}

function settleImmediately(): void {
  clearChoreography();
  isSettled.value = true;
  displayedScore.value = props.evaluation?.totalScore ?? 0;
}

function onSpaceSkip(event: KeyboardEvent): void {
  if (event.repeat) return;
  if (event.code === "Space" || event.key === " ") {
    event.preventDefault();
    settleImmediately();
  }
}

function startChoreography(): void {
  clearChoreography();
  const finalScore = props.evaluation?.totalScore ?? 0;
  displayedScore.value = finalScore;

  if (
    typeof window === "undefined" ||
    prefs.prefersReducedMotion() ||
    typeof requestAnimationFrame !== "function"
  ) {
    isSettled.value = true;
    return;
  }

  isSettled.value = false;
  window.addEventListener("keydown", onSpaceSkip);
  keyListenerAttached = true;

  // Pentatonic star chimes cascading cleanly after the win fanfare (140 / 250 / 360ms)
  const stars = props.evaluation?.stars ?? 0;
  for (let i = 0; i < stars; i++) {
    const id = setTimeout(
      () => {
        useGameAudio()?.play("light", { pitchStep: 2 + i * 2 });
      },
      140 + i * 110,
    );
    timers.push(id);
  }

  // Smooth visual score roll-up (120ms → 420ms), snapped to final score on skip/end
  const rollStartDelay = 120;
  const rollDuration = 300;
  const startTimer = setTimeout(() => {
    const startTs = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTs) / rollDuration);
      const eased = 1 - (1 - progress) ** 3;
      displayedScore.value = Math.round(finalScore * eased);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        displayedScore.value = finalScore;
        rafId = null;
      }
    };
    rafId = requestAnimationFrame(tick);
  }, rollStartDelay);
  timers.push(startTimer);

  // Settle all entrance animations at 580ms
  const settleTimer = setTimeout(() => {
    settleImmediately();
  }, 580);
  timers.push(settleTimer);
}

watch(
  () => props.evaluation?.totalScore,
  (next) => {
    if (isSettled.value) {
      displayedScore.value = next ?? 0;
    }
  },
);

watch(
  () => props.open,
  (isOpen, wasOpen) => {
    if (isOpen) {
      overlayStack.push("victory-slab", () => emit("close"));
      if (wasOpen === false) {
        startChoreography();
      } else {
        // Initial mount with open=true keeps synchronous settled state for SSR/tests
        isSettled.value = true;
        displayedScore.value = props.evaluation?.totalScore ?? 0;
      }
    } else {
      clearChoreography();
      isSettled.value = true;
      overlayStack.pop("victory-slab");
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  clearChoreography();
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

const parBlocks = computed<number | null>(() => {
  if (!props.level || props.commandsUsed === undefined) return null;
  return props.level.parCommands ?? Math.max(1, Math.ceil(props.level.maxCommands * 0.75));
});

const parSteps = computed<number | null>(() => {
  if (!props.level || props.stepsUsed === undefined || props.level.parSteps === undefined) {
    return null;
  }
  return props.level.parSteps;
});

const formattedElapsed = computed<string>(() => {
  if (props.elapsedSec === undefined) {
    return "";
  }
  const mins = Math.floor(props.elapsedSec / 60);
  const secs = props.elapsedSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
});

const unlockedBadgeDefs = computed(() =>
  (props.awards?.newlyUnlockedBadges ?? [])
    .map((id) => getAchievementById(id))
    .filter((def): def is NonNullable<typeof def> => Boolean(def)),
);

const hasInlineAwards = computed<boolean>(() => {
  const a = props.awards;
  if (!a) return false;
  return (
    unlockedBadgeDefs.value.length > 0 ||
    a.rankPromotion !== null ||
    a.unlockedChestLevelId !== null ||
    a.streakFreezeConsumed
  );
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
        class="relative w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-lg bg-[#141928] border-2 border-[#252E4C] shadow-[0_24px_60px_-12px_rgba(4,6,12,0.95)] p-5 sm:p-6 text-stone-100"
        :class="{ 'victory-choreo': !isSettled }"
        @click="!isSettled && settleImmediately()"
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
              :class="[
                star <= earnedStars
                  ? 'bg-amber-400/15 border-amber-300/70 text-amber-300 shadow-[0_0_16px_rgba(252,211,77,0.35)] victory-star'
                  : 'bg-[#141928] border-[#252E4C] text-stone-600',
              ]"
              :style="
                star <= earnedStars && !isSettled
                  ? { animationDelay: `${80 + (star - 1) * 120}ms` }
                  : undefined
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
            class="victory-rank flex items-center gap-2 px-3 py-1.5 rounded-xl border font-display font-bold"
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

        <!-- Zachtronics-lite Par Gauge -->
        <div
          v-if="parBlocks !== null || parSteps !== null"
          data-testid="victory-par-gauge"
          class="flex flex-wrap items-center gap-2 mb-3 text-[11px] font-mono tabular-nums"
        >
          <span
            v-if="parBlocks !== null"
            class="inline-flex items-center gap-1.5 rounded-md border px-2 py-1"
            :class="
              (commandsUsed ?? 0) <= parBlocks
                ? 'border-mint-300/50 bg-mint-300/10 text-mint-200'
                : 'border-[#252E4C] bg-[#0E111B] text-stone-300'
            "
          >
            <UIcon name="i-ph-cube-bold" class="w-3.5 h-3.5" />
            <span>{{ t("victory.parBlocks", { used: commandsUsed, par: parBlocks }) }}</span>
          </span>
          <span
            v-if="parSteps !== null"
            class="inline-flex items-center gap-1.5 rounded-md border px-2 py-1"
            :class="
              (stepsUsed ?? 0) <= parSteps
                ? 'border-mint-300/50 bg-mint-300/10 text-mint-200'
                : 'border-[#252E4C] bg-[#0E111B] text-stone-300'
            "
          >
            <UIcon name="i-ph-footprints-bold" class="w-3.5 h-3.5" />
            <span>{{ t("victory.parSteps", { used: stepsUsed, par: parSteps }) }}</span>
          </span>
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
              {{ displayedScore }}
            </span>
          </div>
        </div>

        <!-- Curated Runic & Big-O Seal Section -->
        <div
          v-if="sealRule"
          class="relative overflow-hidden p-3.5 rounded-xl border mb-4 transition-colors duration-150"
          :class="[
            hasPrimarySeal
              ? 'bg-mint-300/10 border-mint-300/50 shadow-[0_0_20px_rgba(140,229,198,0.12)] victory-seal'
              : 'bg-[#0E111B]/80 border-[#252E4C]',
          ]"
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

        <!-- Inline Completion Awards Strip (zero competing toast storm) -->
        <div
          v-if="hasInlineAwards"
          data-testid="victory-awards-strip"
          class="victory-awards mb-4 space-y-2 rounded-xl border border-amber-300/40 bg-amber-400/5 p-3"
        >
          <p class="font-mono text-[10px] font-bold uppercase tracking-widest text-amber-200">
            {{ t("victory.awardsTitle") }}
          </p>

          <!-- Streak Freeze Shield Notice -->
          <div
            v-if="awards?.streakFreezeConsumed"
            data-testid="victory-freeze-notice"
            class="flex items-center gap-2 rounded-lg border border-sky-300/45 bg-sky-400/10 px-2.5 py-1.5 text-xs font-mono font-semibold text-sky-200"
          >
            <UIcon name="i-ph-snowflake-bold" class="w-4 h-4 shrink-0" />
            <span>{{ t("victory.freezeSaved") }}</span>
          </div>

          <!-- Rank Promotion -->
          <div
            v-if="awards?.rankPromotion"
            data-testid="victory-rank-promotion"
            class="flex items-center gap-2 rounded-lg border border-violet-300/45 bg-violet-400/10 px-2.5 py-1.5 text-xs font-display font-bold text-violet-100"
          >
            <UIcon :name="awards.rankPromotion.to.icon" class="w-4 h-4 shrink-0 text-amber-300" />
            <span>
              {{
                t("victory.rankUp", {
                  from: localize(awards.rankPromotion.from.title),
                  to: localize(awards.rankPromotion.to.title),
                })
              }}
            </span>
          </div>

          <!-- Newly Unlocked Badges -->
          <div v-if="unlockedBadgeDefs.length > 0" class="flex flex-wrap gap-1.5">
            <span
              v-for="badge in unlockedBadgeDefs"
              :key="badge.id"
              :data-testid="`victory-badge-${badge.id}`"
              class="inline-flex items-center gap-1.5 rounded-full border border-amber-300/50 bg-[#0E111B] px-2.5 py-1 text-[11px] font-mono font-bold text-amber-200"
            >
              <UIcon :name="badge.icon" class="w-3.5 h-3.5" />
              <span>{{ localize(badge.title) }}</span>
            </span>
          </div>

          <!-- Milestone Chest Ready CTA -->
          <div
            v-if="awards?.unlockedChestLevelId !== null"
            data-testid="victory-chest-ready"
            class="flex items-center justify-between gap-2 rounded-lg border border-amber-300/55 bg-amber-400/10 px-2.5 py-1.5"
          >
            <span
              class="inline-flex items-center gap-1.5 text-xs font-display font-bold text-amber-100"
            >
              <UIcon name="i-ph-treasure-chest-bold" class="w-4 h-4 text-amber-300" />
              <span>{{ t("victory.chestReady") }}</span>
            </span>
            <button
              type="button"
              class="rounded-md bg-amber-300 px-2.5 py-1 text-[10px] font-display font-bold uppercase tracking-wider text-[#0E111B] hover:bg-amber-200 transition-colors cursor-pointer"
              @click="emit('trail')"
            >
              {{ t("victory.openChest") }}
            </button>
          </div>
        </div>

        <!-- Inline Boss Epilogue Ribbon (W1–W7) -->
        <div
          v-if="epilogue"
          data-testid="victory-epilogue-ribbon"
          class="mb-4 rounded-lg border border-mint-300/45 bg-mint-300/10 p-3 flex items-start gap-2.5"
        >
          <UIcon name="i-ph-sparkle-fill" class="w-4 h-4 shrink-0 text-mint-300 mt-0.5" />
          <div class="min-w-0 space-y-0.5">
            <p class="font-display text-[11px] font-bold uppercase tracking-wider text-mint-200">
              Lumen · {{ localize(epilogue.title) }}
            </p>
            <p class="text-xs text-stone-100 leading-relaxed">
              {{ localize(epilogue.text) }}
            </p>
          </div>
        </div>

        <p
          v-if="nearMissWinText"
          data-testid="victory-near-miss-hint"
          class="mb-4 px-2.5 py-1.5 rounded-md bg-amber-400/10 border border-amber-300/35 text-[11px] font-mono font-semibold text-amber-200"
        >
          {{ nearMissWinText }}
        </p>

        <!-- Action Buttons (active at t=0) -->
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

        <p v-if="!isSettled" class="mt-2.5 text-center font-mono text-[10px] text-stone-500">
          {{ t("victory.skipHint") }}
        </p>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
@keyframes star-pop {
  0% {
    opacity: 0.25;
    transform: scale(0.55) rotate(-14deg);
  }
  70% {
    opacity: 1;
    transform: scale(1.16) rotate(4deg);
  }
  100% {
    opacity: 1;
    transform: scale(1) rotate(0deg);
  }
}

@keyframes rank-stamp {
  0% {
    opacity: 0;
    transform: scale(1.45) rotate(-6deg);
  }
  100% {
    opacity: 1;
    transform: scale(1) rotate(0deg);
  }
}

@keyframes seal-sheen {
  0% {
    transform: translateX(-120%) skewX(-20deg);
  }
  100% {
    transform: translateX(220%) skewX(-20deg);
  }
}

@keyframes awards-in {
  0% {
    opacity: 0;
    transform: translateY(8px);
  }
  100% {
    opacity: 1;
    transform: translateY(0);
  }
}

.victory-choreo .victory-star {
  animation: star-pop 240ms var(--ease-spring, cubic-bezier(0.34, 1.56, 0.64, 1)) both;
}

.victory-choreo .victory-rank {
  animation: rank-stamp 220ms var(--ease-out, ease-out) 380ms both;
}

.victory-choreo .victory-seal::after {
  content: "";
  position: absolute;
  inset: 0;
  width: 45%;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.22), transparent);
  pointer-events: none;
  animation: seal-sheen 420ms ease-out 260ms both;
}

.victory-choreo .victory-awards {
  animation: awards-in 240ms var(--ease-out, ease-out) 340ms both;
}

@media (prefers-reduced-motion: reduce) {
  :global(html:not([data-motion="full"])) .victory-choreo .victory-star,
  :global(html:not([data-motion="full"])) .victory-choreo .victory-rank,
  :global(html:not([data-motion="full"])) .victory-choreo .victory-awards,
  :global(html:not([data-motion="full"])) .victory-choreo .victory-seal::after {
    animation: none !important;
  }
}

:global(html[data-motion="reduced"]) .victory-choreo .victory-star,
:global(html[data-motion="reduced"]) .victory-choreo .victory-rank,
:global(html[data-motion="reduced"]) .victory-choreo .victory-awards,
:global(html[data-motion="reduced"]) .victory-choreo .victory-seal::after {
  animation: none !important;
}
</style>
