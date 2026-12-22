<script setup lang="ts">
import type { NearMissHint } from "#shared/engine/nearMiss";
import type { FailReason } from "#shared/engine/vm";
import { getDdaPolicy } from "#shared/engine/dda";
import { computed, ref, watch } from "vue";
import { useGameEngine } from "~/composables/useGameEngine";
import { useLocalize, useSafeI18n } from "~/composables/useLocalize";
import { useGameStore } from "~/stores/game";

type CompanionExpression = "idle" | "thinking" | "spark" | "swirl" | "curious" | "celebrate";

const props = withDefaults(
  defineProps<{
    placement?: "bottom-left" | "stage-bottom-left" | "above-dock" | "above-dock-expanded";
  }>(),
  {
    placement: "bottom-left",
  },
);

const emit = defineEmits<{
  (e: "openVictory"): void;
  (e: "openDebugger"): void;
  (e: "retry"): void;
}>();

const FR_FALLBACK: Record<string, string> = {
  "companion.label": "Compagnon du Sanctuaire",
  "companion.idleTitle": "Objectif du niveau",
  "companion.runningTitle": "Exécution en cours...",
  "companion.runningDesc": "J'observe ton programme étape par étape.",
  "companion.adviceTitle": "Conseil du Sanctuaire",
  "companion.winTitle": "Sanctuaire éveillé !",
  "companion.winDesc": "Toutes les balises brillent. Consulte ton score et ton sceau !",
  "companion.debug": "Déboguer",
  "companion.close": "Masquer",
  "companion.showHint": "Indice",
  "controls.failTitle": "Oups !",
  "controls.openVictory": "Score / Sceau",
  "common.retry": "Réessayer",
  "debugger.failReason.INVALID_MOVE":
    "Déplacement impossible : vide, obstacle ou hauteur incompatible.",
  "debugger.failReason.INVALID_JUMP":
    "Saut impossible : écart de hauteur trop grand ou cible hors grille.",
  "debugger.failReason.STEP_LIMIT":
    "Limite d'étapes atteinte : votre programme boucle trop longtemps.",
  "debugger.failReason.RECURSION_LIMIT":
    "Limite de récursion atteinte : la procédure P1 s'appelle trop profondément.",
  "debugger.failReason.INCOMPLETE_GOALS": "Toutes les balises n'ont pas été allumées.",
  "dda.nextHint": "Indice suivant",
  "dda.fallbackInvalidMove":
    "Vérifie la case devant le robot : évite le vide et assure-toi que la hauteur est identique.",
  "dda.fallbackInvalidJump":
    "Le saut ne permet de monter ou descendre que d'un seul niveau de hauteur à la fois.",
  "dda.fallbackStepLimit":
    "Réduis le nombre de répétitions ou ajoute une condition Si Rune pour éviter une boucle infinie.",
  "dda.fallbackRecursionLimit":
    "Protège l'appel à P1 avec une condition Si Rune pour arrêter la récursion.",
  "dda.fallbackIncompleteGoals": "Assure-toi d'exécuter ALLUMER (LIGHT) sur chaque balise cible.",
  "nearMiss.failBeacons": "{lit}/{required} balises allumées (étape {step})",
  "nearMiss.failBlocked": "Bloqué à l'étape {step}",
  "nearMiss.failExit": "Sortie non atteinte (étape {step})",
  "nearMiss.failWrongState": "{lit}/{required} balises dans le bon état (étape {step})",
  "nearMiss.failWrongSpeech": "Parole incorrecte à l'étape {step}",
  "nearMiss.failLimit": "Limite atteinte à l'étape {step}",
  "blackBox.ruleHidden":
    "Règle masquée — observez le Bot Fantôme (Écho A/B), puis Sondez librement avant de valider.",
};

const store = useGameStore();
const engine = useGameEngine();
const { localize } = useLocalize();
const { t: tLabel } = useSafeI18n(FR_FALLBACK);

const isUserToggledOpen = ref(false);
const isDismissedForOutcome = ref(false);
const isManualHintRevealed = ref(false);
const hintIndex = ref(0);

const level = computed(() => store.currentLevel);
const ddaPolicy = computed(() => getDdaPolicy(level.value));
const isDescriptionHidden = computed(() => {
  if (!level.value?.blackBox?.hideDescription) return false;
  const threshold = ddaPolicy.value.unveilDescriptionThreshold;
  return threshold === null || store.consecutiveFails < threshold;
});
const levelDescription = computed(() =>
  isDescriptionHidden.value ? tLabel("blackBox.ruleHidden") : localize(level.value?.description),
);
const levelHints = computed(() => level.value?.hints ?? []);

const failReason = computed<FailReason | undefined>(() => store.lastRunResult?.failReason);
const isDdaAdviceMode = computed<boolean>(
  () =>
    (store.consecutiveFails >= ddaPolicy.value.revealHintThreshold || isManualHintRevealed.value) &&
    store.status !== "WIN",
);

watch(
  () => store.levelLoadedAt,
  () => {
    hintIndex.value = 0;
    isUserToggledOpen.value = false;
    isDismissedForOutcome.value = false;
    isManualHintRevealed.value = false;
  },
);

watch(
  () => store.status,
  (status, prev) => {
    if (status === "RUNNING") {
      isDismissedForOutcome.value = false;
    } else if ((status === "FAIL" || status === "WIN") && status !== prev) {
      isDismissedForOutcome.value = false;
    }
  },
);

const expression = computed<CompanionExpression>(() => {
  if (store.status === "WIN") {
    return "celebrate";
  }
  if (store.status === "RUNNING") {
    return "thinking";
  }
  if (store.status === "FAIL" || isDdaAdviceMode.value) {
    if (failReason.value === "INVALID_MOVE" || failReason.value === "INVALID_JUMP") {
      return "spark";
    }
    if (failReason.value === "STEP_LIMIT" || failReason.value === "RECURSION_LIMIT") {
      return "swirl";
    }
    return "curious";
  }
  return "idle";
});

const isBubbleOpen = computed<boolean>(() => {
  if (isUserToggledOpen.value) {
    return true;
  }
  if (isDismissedForOutcome.value) {
    return false;
  }
  return (
    store.status === "FAIL" ||
    store.status === "WIN" ||
    store.consecutiveFails >= ddaPolicy.value.revealHintThreshold
  );
});

const failExplanation = computed<string>(() => {
  if (!failReason.value) {
    return tLabel("debugger.failReason.INCOMPLETE_GOALS");
  }
  return tLabel(`debugger.failReason.${failReason.value}`);
});

function formatNearMiss(hint: NearMissHint | null | undefined): string {
  if (!hint) {
    return "";
  }
  switch (hint.kind) {
    case "fail_beacons_lit":
      return tLabel("nearMiss.failBeacons", {
        lit: hint.lit,
        required: hint.required,
        step: hint.step,
      });
    case "fail_blocked":
      return tLabel("nearMiss.failBlocked", { step: hint.step });
    case "fail_exit_not_reached":
      return tLabel("nearMiss.failExit", { step: hint.step });
    case "fail_wrong_state":
      return tLabel("nearMiss.failWrongState", {
        lit: hint.lit,
        required: hint.required,
        step: hint.step,
      });
    case "fail_wrong_speech":
      return tLabel("nearMiss.failWrongSpeech", { step: hint.step });
    case "fail_limit":
      return tLabel("nearMiss.failLimit", { step: hint.step });
    default:
      return "";
  }
}

const nearMissText = computed<string>(() => formatNearMiss(store.lastRunResult?.nearMissHint));

const adviceText = computed<string>(() => {
  if (levelHints.value.length > 0) {
    const safeIdx = hintIndex.value % levelHints.value.length;
    return localize(levelHints.value[safeIdx]);
  }
  switch (failReason.value) {
    case "INVALID_MOVE":
      return tLabel("dda.fallbackInvalidMove");
    case "INVALID_JUMP":
      return tLabel("dda.fallbackInvalidJump");
    case "STEP_LIMIT":
      return tLabel("dda.fallbackStepLimit");
    case "RECURSION_LIMIT":
      return tLabel("dda.fallbackRecursionLimit");
    case "INCOMPLETE_GOALS":
    default:
      return tLabel("dda.fallbackIncompleteGoals");
  }
});

const accentHex = computed<string>(() => {
  if (expression.value === "celebrate" || expression.value === "spark") {
    return "#FBBF24";
  }
  if (expression.value === "swirl" || expression.value === "curious") {
    return "#A78BFA";
  }
  if (expression.value === "thinking") {
    return "#38BDF8";
  }
  return "#8CE5C6";
});

const bubbleBorderClass = computed<string>(() => {
  if (store.status === "WIN") {
    return "border-amber-300/60 shadow-[0_14px_38px_-10px_rgba(251,191,36,0.32)]";
  }
  if (isDdaAdviceMode.value || expression.value === "spark") {
    return "border-amber-400/55 shadow-[0_14px_38px_-10px_rgba(251,191,36,0.24)]";
  }
  if (store.status === "FAIL") {
    return "border-violet-400/60 shadow-[0_14px_38px_-10px_rgba(167,139,250,0.3)]";
  }
  if (store.status === "RUNNING") {
    return "border-sky-400/55 shadow-[0_14px_38px_-10px_rgba(56,189,248,0.24)]";
  }
  return "border-[var(--world-accent,#8ce5c6)]/55 shadow-[0_14px_38px_-10px_rgba(140,229,198,0.22)]";
});

const avatarRingClass = computed<string>(() => {
  if (expression.value === "celebrate") {
    return "border-amber-300/85 bg-amber-400/15 shadow-[0_0_24px_rgba(251,191,36,0.48)]";
  }
  if (expression.value === "spark") {
    return "border-amber-400/80 bg-amber-400/12 shadow-[0_0_20px_rgba(251,191,36,0.38)]";
  }
  if (expression.value === "swirl" || expression.value === "curious") {
    return "border-violet-400/80 bg-violet-400/12 shadow-[0_0_20px_rgba(167,139,250,0.38)]";
  }
  if (expression.value === "thinking") {
    return "border-sky-400/80 bg-sky-400/12 shadow-[0_0_20px_rgba(56,189,248,0.38)]";
  }
  return "border-[var(--world-accent,#8ce5c6)]/75 bg-[#141928]/95 shadow-[0_0_20px_rgba(140,229,198,0.28)]";
});

const hasUnreadAttention = computed<boolean>(
  () =>
    !isBubbleOpen.value &&
    (store.status === "WIN" ||
      store.status === "FAIL" ||
      store.consecutiveFails >= ddaPolicy.value.revealHintThreshold),
);

function toggleBubble(): void {
  if (isBubbleOpen.value) {
    isUserToggledOpen.value = false;
    isDismissedForOutcome.value = true;
  } else {
    isUserToggledOpen.value = true;
    isDismissedForOutcome.value = false;
  }
}

function dismissBubble(): void {
  isUserToggledOpen.value = false;
  isDismissedForOutcome.value = true;
}

function revealHint(): void {
  isManualHintRevealed.value = true;
  isUserToggledOpen.value = true;
}

function handleNextHint(): void {
  if (levelHints.value.length <= 1) {
    return;
  }
  hintIndex.value = (hintIndex.value + 1) % levelHints.value.length;
}

function handleRetry(): void {
  engine.stop();
  isDismissedForOutcome.value = true;
  isUserToggledOpen.value = false;
  emit("retry");
}

function handleDebug(): void {
  emit("openDebugger");
}
</script>

<template>
  <div
    data-testid="sanctum-companion"
    class="z-30 flex flex-col items-start gap-2.5 pointer-events-none transition-[bottom] duration-200"
    :class="
      props.placement === 'stage-bottom-left'
        ? 'absolute left-3 bottom-3 z-20'
        : props.placement === 'above-dock-expanded'
          ? 'fixed left-3 sm:left-4 bottom-[295px] sm:bottom-[285px] max-sm:bottom-auto max-sm:top-[140px] max-sm:flex-col-reverse'
          : props.placement === 'above-dock'
            ? 'fixed left-3 sm:left-4 bottom-[215px] sm:bottom-[205px] max-sm:bottom-auto max-sm:top-[140px] max-sm:flex-col-reverse'
            : 'fixed left-3 sm:left-4 bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:bottom-4'
    "
  >
    <!-- Speech Bubble -->
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="translate-y-2 scale-95 opacity-0"
      enter-to-class="translate-y-0 scale-100 opacity-100"
      leave-active-class="transition duration-150 ease-out"
      leave-from-class="translate-y-0 scale-100 opacity-100"
      leave-to-class="translate-y-2 scale-95 opacity-0"
    >
      <div
        v-if="isBubbleOpen && level"
        data-testid="companion-bubble"
        role="status"
        class="pointer-events-auto relative w-[285px] sm:w-[330px] rounded-xl bg-[#121726]/96 backdrop-blur-xl border-2 p-3.5 text-stone-100"
        :class="bubbleBorderClass"
      >
        <div class="flex items-start justify-between gap-2 mb-2">
          <div class="flex items-center gap-1.5 min-w-0">
            <UIcon
              :name="
                store.status === 'WIN'
                  ? 'i-ph-trophy-bold'
                  : isDdaAdviceMode
                    ? 'i-ph-lightbulb-bold'
                    : store.status === 'FAIL'
                      ? 'i-ph-warning-circle-bold'
                      : store.status === 'RUNNING'
                        ? 'i-ph-cpu-bold'
                        : 'i-ph-sparkle-bold'
              "
              class="w-4 h-4 shrink-0"
              :class="
                store.status === 'WIN'
                  ? 'text-amber-300'
                  : isDdaAdviceMode
                    ? 'text-amber-300'
                    : store.status === 'FAIL'
                      ? 'text-violet-300'
                      : store.status === 'RUNNING'
                        ? 'text-sky-300'
                        : 'text-mint-300'
              "
            />
            <span
              class="text-[11px] font-display font-bold uppercase tracking-wider truncate"
              :class="
                store.status === 'WIN'
                  ? 'text-amber-200'
                  : isDdaAdviceMode
                    ? 'text-amber-200'
                    : store.status === 'FAIL'
                      ? 'text-violet-200'
                      : store.status === 'RUNNING'
                        ? 'text-sky-200'
                        : 'text-mint-300'
              "
            >
              {{
                store.status === "WIN"
                  ? tLabel("companion.winTitle")
                  : isDdaAdviceMode
                    ? tLabel("companion.adviceTitle")
                    : store.status === "FAIL"
                      ? tLabel("controls.failTitle")
                      : store.status === "RUNNING"
                        ? tLabel("companion.runningTitle")
                        : tLabel("companion.idleTitle")
              }}
            </span>
            <span
              v-if="isDdaAdviceMode && levelHints.length > 0"
              class="px-1.5 py-0.2 rounded-full bg-amber-300/15 border border-amber-300/35 text-[9px] font-mono font-bold text-amber-200 shrink-0"
            >
              {{ (hintIndex % levelHints.length) + 1 }}/{{ levelHints.length }}
            </span>
          </div>

          <button
            type="button"
            data-testid="companion-close"
            :aria-label="tLabel('companion.close')"
            class="p-1 rounded-md text-stone-400 hover:text-stone-100 hover:bg-[#252E4C]/60 transition-colors cursor-pointer shrink-0"
            @click="dismissBubble"
          >
            <UIcon name="i-ph-x-bold" class="w-3.5 h-3.5" />
          </button>
        </div>

        <!-- Body Copy -->
        <p
          v-if="store.status === 'WIN'"
          data-testid="companion-message"
          class="text-xs text-stone-200 leading-relaxed mb-2.5"
        >
          {{ tLabel("companion.winDesc") }}
        </p>

        <div v-else-if="isDdaAdviceMode" class="flex flex-col gap-2 mb-2.5">
          <p
            v-if="store.status === 'FAIL' && nearMissText"
            data-testid="near-miss-hint"
            class="text-[11px] font-mono font-semibold text-amber-200 bg-amber-400/10 border border-amber-400/30 rounded-md px-2 py-1"
          >
            {{ nearMissText }}
          </p>
          <p
            v-if="store.status === 'FAIL'"
            data-testid="companion-fail-reason"
            class="text-[11px] text-violet-200/90 leading-snug"
          >
            {{ failExplanation }}
          </p>
          <p
            data-testid="dda-hint-text"
            class="text-xs text-stone-100 leading-relaxed pl-2.5 border-l-2 border-amber-300/70"
          >
            {{ adviceText }}
          </p>
        </div>

        <div v-else-if="store.status === 'FAIL'" class="flex flex-col gap-1.5 mb-2.5">
          <p
            v-if="nearMissText"
            data-testid="near-miss-hint"
            class="text-[11px] font-mono font-semibold text-amber-200 bg-amber-400/10 border border-amber-400/30 rounded-md px-2 py-1"
          >
            {{ nearMissText }}
          </p>
          <p data-testid="companion-message" class="text-xs text-stone-200 leading-relaxed">
            {{ failExplanation }}
          </p>
        </div>

        <p
          v-else-if="store.status === 'RUNNING'"
          data-testid="companion-message"
          class="text-xs text-sky-100/90 leading-relaxed"
        >
          {{ tLabel("companion.runningDesc") }}
        </p>

        <p v-else data-testid="companion-message" class="text-xs text-stone-200 leading-relaxed">
          {{ levelDescription }}
        </p>

        <!-- Action Strip -->
        <div
          v-if="
            store.status === 'WIN' ||
            store.status === 'FAIL' ||
            isDdaAdviceMode ||
            (store.status === 'IDLE' && levelHints.length > 0)
          "
          class="flex flex-wrap items-center gap-1.5 mt-2.5"
        >
          <UButton
            v-if="store.status === 'WIN'"
            data-testid="companion-open-victory"
            icon="i-ph-seal-check-bold"
            size="xs"
            color="primary"
            variant="solid"
            class="bg-amber-300 hover:bg-amber-200 text-[#0E111B] font-display font-bold uppercase tracking-wider text-[10px] cursor-pointer"
            @click="emit('openVictory')"
          >
            {{ tLabel("controls.openVictory") }}
          </UButton>

          <template v-else>
            <UButton
              v-if="store.status === 'FAIL'"
              data-testid="companion-retry"
              icon="i-ph-arrow-clockwise-bold"
              size="xs"
              color="secondary"
              variant="solid"
              class="bg-violet-400 hover:bg-violet-300 text-[#0E111B] font-display font-bold uppercase tracking-wider text-[10px] cursor-pointer"
              @click="handleRetry"
            >
              {{ tLabel("common.retry") }}
            </UButton>

            <UButton
              v-if="store.status === 'FAIL'"
              data-testid="companion-debug"
              icon="i-ph-clock-counter-clockwise-bold"
              size="xs"
              color="neutral"
              variant="outline"
              class="border-[#3E4C6E] bg-[#0E111B] text-stone-200 hover:border-mint-300 font-mono text-[10px] cursor-pointer"
              @click="handleDebug"
            >
              {{ tLabel("companion.debug") }}
            </UButton>

            <UButton
              v-if="!isDdaAdviceMode && levelHints.length > 0"
              data-testid="companion-hint-btn"
              icon="i-ph-lightbulb-bold"
              size="xs"
              color="neutral"
              variant="outline"
              class="border-amber-400/40 bg-[#0E111B] text-amber-200 hover:border-amber-300 font-mono text-[10px] cursor-pointer ml-auto"
              @click="revealHint"
            >
              {{ tLabel("companion.showHint") }}
            </UButton>

            <UButton
              v-if="isDdaAdviceMode && levelHints.length > 1"
              data-testid="dda-next-hint"
              icon="i-ph-arrow-right-bold"
              size="xs"
              color="neutral"
              variant="outline"
              class="border-amber-400/40 bg-[#0E111B] text-amber-200 hover:border-amber-300 font-mono text-[10px] cursor-pointer ml-auto"
              @click="handleNextHint"
            >
              {{ tLabel("dda.nextHint") }}
            </UButton>
          </template>
        </div>

        <!-- Subtle Speech Tail -->
        <span
          aria-hidden="true"
          class="hidden sm:block absolute -bottom-[7px] left-5 w-3 h-3 rotate-45 bg-[#121726] border-r-2 border-b-2"
          :class="
            store.status === 'WIN' || isDdaAdviceMode
              ? 'border-amber-300/60'
              : store.status === 'FAIL'
                ? 'border-violet-400/60'
                : store.status === 'RUNNING'
                  ? 'border-sky-400/55'
                  : 'border-[var(--world-accent,#8ce5c6)]/55'
          "
        />
      </div>
    </Transition>

    <!-- Bioluminescent Wisp Avatar Trigger -->
    <button
      type="button"
      data-testid="companion-avatar"
      :aria-label="tLabel('companion.label')"
      :aria-expanded="isBubbleOpen"
      class="pointer-events-auto relative w-12 h-12 rounded-full border-2 flex items-center justify-center transition-[transform,border-color,box-shadow] duration-150 cursor-pointer backdrop-blur-md hover:scale-105 active:scale-95"
      :class="[avatarRingClass, `wisp-${expression}`]"
      @click="toggleBubble"
    >
      <!-- Unread notification pip -->
      <span
        v-if="hasUnreadAttention"
        aria-hidden="true"
        class="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-amber-300 ring-2 ring-[#0E111B] animate-pulse"
      />

      <svg viewBox="0 0 48 48" class="w-9 h-9 overflow-visible">
        <!-- Rotating Runic Halo -->
        <circle
          cx="24"
          cy="24"
          r="16"
          fill="none"
          :stroke="accentHex"
          stroke-width="1.4"
          stroke-dasharray="4 3"
          opacity="0.75"
          :class="expression === 'thinking' ? 'wisp-halo-spin' : ''"
        />

        <!-- Inner Bioluminescent Glow -->
        <circle cx="24" cy="24" r="11" :fill="accentHex" opacity="0.12" />

        <!-- Wisp Flame / Teardrop Core -->
        <path
          d="M24 9 C31 12, 35 18, 34 26 C33 32, 28 36, 24 38 C20 36, 15 32, 14 26 C13 18, 17 12, 24 9 Z"
          fill="#161C2E"
          :stroke="accentHex"
          stroke-width="1.9"
        />

        <!-- Celebrate Crescent Eyes -->
        <template v-if="expression === 'celebrate'">
          <path
            d="M17.5 23.5 Q20 20 22.5 23.5"
            fill="none"
            stroke="#FBBF24"
            stroke-width="2"
            stroke-linecap="round"
          />
          <path
            d="M25.5 23.5 Q28 20 30.5 23.5"
            fill="none"
            stroke="#FBBF24"
            stroke-width="2"
            stroke-linecap="round"
          />
          <path
            d="M21 28 Q24 31 27 28"
            fill="none"
            stroke="#FBBF24"
            stroke-width="1.6"
            stroke-linecap="round"
          />
          <circle cx="11" cy="12" r="1.5" fill="#FBBF24" />
          <circle cx="37" cy="13" r="1.3" fill="#FBBF24" />
        </template>

        <!-- Swirl / Loop Eyes -->
        <template v-else-if="expression === 'swirl'">
          <circle cx="20" cy="23" r="2.4" fill="none" stroke="#C4B5FD" stroke-width="1.6" />
          <circle cx="20" cy="23" r="0.8" fill="#C4B5FD" />
          <circle cx="28" cy="23" r="2.4" fill="none" stroke="#C4B5FD" stroke-width="1.6" />
          <circle cx="28" cy="23" r="0.8" fill="#C4B5FD" />
          <path
            d="M21.5 29 Q24 27.5 26.5 29"
            fill="none"
            stroke="#C4B5FD"
            stroke-width="1.4"
            stroke-linecap="round"
          />
        </template>

        <!-- Spark / Startled Eyes -->
        <template v-else-if="expression === 'spark'">
          <path
            d="M18.5 21 L22 23 L18.5 25"
            fill="none"
            stroke="#FBBF24"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <path
            d="M29.5 21 L26 23 L29.5 25"
            fill="none"
            stroke="#FBBF24"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <circle cx="24" cy="29" r="1.4" fill="none" stroke="#FBBF24" stroke-width="1.4" />
        </template>

        <!-- Thinking / Executing Eyes -->
        <template v-else-if="expression === 'thinking'">
          <rect x="18" y="22" width="4.2" height="2.2" rx="1.1" fill="#38BDF8" />
          <rect x="25.8" y="22" width="4.2" height="2.2" rx="1.1" fill="#38BDF8" />
          <circle cx="24" cy="28.8" r="1" fill="#38BDF8" opacity="0.85" />
        </template>

        <!-- Idle / Curious Expressive Eyes with gentle blink -->
        <template v-else>
          <g class="wisp-eyes-blink">
            <circle cx="20.2" cy="23" r="2.1" :fill="accentHex" />
            <circle cx="27.8" cy="23" r="2.1" :fill="accentHex" />
            <circle cx="20.9" cy="22.3" r="0.65" fill="#FFFFFF" opacity="0.9" />
            <circle cx="28.5" cy="22.3" r="0.65" fill="#FFFFFF" opacity="0.9" />
          </g>
          <path
            v-if="expression === 'curious'"
            d="M22 29 Q24 28 26 29.5"
            fill="none"
            :stroke="accentHex"
            stroke-width="1.4"
            stroke-linecap="round"
          />
          <path
            v-else
            d="M21.8 28.2 Q24 29.8 26.2 28.2"
            fill="none"
            :stroke="accentHex"
            stroke-width="1.4"
            stroke-linecap="round"
            opacity="0.85"
          />
        </template>
      </svg>
    </button>
  </div>
</template>

<style scoped>
@keyframes wisp-bob {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-3.5px);
  }
}

@keyframes wisp-blink {
  0%,
  92%,
  100% {
    transform: scaleY(1);
  }
  96% {
    transform: scaleY(0.12);
  }
}

@keyframes wisp-spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.wisp-idle {
  animation: wisp-bob 3.2s ease-in-out infinite;
}

.wisp-thinking {
  animation: wisp-bob 1.5s ease-in-out infinite;
}

.wisp-celebrate {
  animation: wisp-bob 0.8s ease-in-out infinite;
}

.wisp-eyes-blink {
  transform-origin: 24px 23px;
  animation: wisp-blink 4.6s ease-in-out infinite;
}

.wisp-halo-spin {
  transform-origin: 24px 24px;
  animation: wisp-spin 5s linear infinite;
}

@media (prefers-reduced-motion: reduce) {
  .wisp-idle,
  .wisp-thinking,
  .wisp-celebrate,
  .wisp-eyes-blink,
  .wisp-halo-spin {
    animation: none !important;
  }
}
</style>
