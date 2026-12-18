<script setup lang="ts">
import type { FailReason } from "#shared/engine/vm";
import { computed, ref, watch } from "vue";
import { useGameEngine } from "~/composables/useGameEngine";
import { useLocalize, useSafeI18n } from "~/composables/useLocalize";
import { useGameStore } from "~/stores/game";

type CompanionExpression = "idle" | "spark" | "swirl" | "curious" | "celebrate";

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
  "companion.adviceTitle": "Conseil du Sanctuaire",
  "companion.winTitle": "Sanctuaire éveillé !",
  "companion.winDesc": "Toutes les balises brillent. Consulte ton score et ton sceau !",
  "companion.debug": "Déboguer",
  "companion.close": "Masquer",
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
};

const store = useGameStore();
const engine = useGameEngine();
const { localize } = useLocalize();
const { t: tLabel } = useSafeI18n(FR_FALLBACK);

const isUserToggledOpen = ref(false);
const isDismissedForOutcome = ref(false);
const hintIndex = ref(0);

const level = computed(() => store.currentLevel);
const levelDescription = computed(() => localize(level.value?.description));
const levelHints = computed(() => level.value?.hints ?? []);

const failReason = computed<FailReason | undefined>(() => store.lastRunResult?.failReason);
const isDdaAdviceMode = computed<boolean>(
  () => store.consecutiveFails >= 2 && store.status !== "WIN",
);

watch(
  () => store.levelLoadedAt,
  () => {
    hintIndex.value = 0;
    isUserToggledOpen.value = false;
    isDismissedForOutcome.value = false;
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
  return store.status === "FAIL" || store.status === "WIN" || isDdaAdviceMode.value;
});

const failExplanation = computed<string>(() => {
  if (!failReason.value) {
    return tLabel("debugger.failReason.INCOMPLETE_GOALS");
  }
  return tLabel(`debugger.failReason.${failReason.value}`);
});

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

const bubbleBorderClass = computed<string>(() => {
  if (store.status === "WIN") {
    return "border-amber-300/60 shadow-[0_12px_36px_-10px_rgba(251,191,36,0.3)]";
  }
  if (isDdaAdviceMode.value || expression.value === "spark") {
    return "border-amber-400/50 shadow-[0_12px_36px_-10px_rgba(251,191,36,0.22)]";
  }
  if (store.status === "FAIL") {
    return "border-violet-400/55 shadow-[0_12px_36px_-10px_rgba(167,139,250,0.28)]";
  }
  return "border-[var(--world-accent,#8ce5c6)]/55 shadow-[0_12px_36px_-10px_rgba(140,229,198,0.2)]";
});

const avatarRingClass = computed<string>(() => {
  if (expression.value === "celebrate") {
    return "border-amber-300/80 bg-amber-400/15 shadow-[0_0_22px_rgba(251,191,36,0.45)]";
  }
  if (expression.value === "spark") {
    return "border-amber-400/75 bg-amber-400/12 shadow-[0_0_18px_rgba(251,191,36,0.35)]";
  }
  if (expression.value === "swirl" || expression.value === "curious") {
    return "border-violet-400/75 bg-violet-400/12 shadow-[0_0_18px_rgba(167,139,250,0.35)]";
  }
  return "border-[var(--world-accent,#8ce5c6)]/70 bg-[#141928]/95 shadow-[0_0_18px_rgba(140,229,198,0.25)]";
});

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
    class="z-30 flex flex-col items-start gap-2 pointer-events-none transition-[bottom] duration-200"
    :class="
      props.placement === 'stage-bottom-left'
        ? 'absolute left-3 bottom-3 z-20'
        : props.placement === 'above-dock-expanded'
          ? 'fixed left-3 sm:left-4 bottom-[295px] sm:bottom-[285px] max-sm:bottom-auto max-sm:top-[140px] max-sm:flex-col-reverse'
          : props.placement === 'above-dock'
            ? 'fixed left-3 sm:left-4 bottom-[215px] sm:bottom-[205px] max-sm:bottom-auto max-sm:top-[140px] max-sm:flex-col-reverse'
            : 'fixed left-3 sm:left-4 bottom-3 sm:bottom-4'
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
        class="pointer-events-auto w-[285px] sm:w-[320px] rounded-lg bg-[#141928]/95 backdrop-blur-md border-2 p-3 text-stone-100"
        :class="bubbleBorderClass"
      >
        <div class="flex items-start justify-between gap-2 mb-1.5">
          <div class="flex items-center gap-1.5 min-w-0">
            <UIcon
              :name="
                store.status === 'WIN'
                  ? 'i-ph-trophy-bold'
                  : isDdaAdviceMode
                    ? 'i-ph-lightbulb-bold'
                    : store.status === 'FAIL'
                      ? 'i-ph-warning-circle-bold'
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
                      : tLabel("companion.idleTitle")
              }}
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
            v-if="store.status === 'FAIL'"
            data-testid="companion-fail-reason"
            class="text-[11px] text-violet-200/90 leading-snug"
          >
            {{ failExplanation }}
          </p>
          <p
            data-testid="dda-hint-text"
            class="text-xs text-stone-100 leading-relaxed pl-2 border-l-2 border-amber-300/70"
          >
            {{ adviceText }}
          </p>
        </div>

        <p
          v-else-if="store.status === 'FAIL'"
          data-testid="companion-message"
          class="text-xs text-stone-200 leading-relaxed mb-2.5"
        >
          {{ failExplanation }}
        </p>

        <p v-else data-testid="companion-message" class="text-xs text-stone-200 leading-relaxed">
          {{ levelDescription }}
        </p>

        <!-- Action Strip -->
        <div
          v-if="store.status === 'WIN' || store.status === 'FAIL' || isDdaAdviceMode"
          class="flex flex-wrap items-center gap-1.5"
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
      <svg viewBox="0 0 48 48" class="w-9 h-9 overflow-visible">
        <!-- Wisp Halo -->
        <circle
          cx="24"
          cy="24"
          r="15"
          fill="none"
          :stroke="
            expression === 'celebrate' || expression === 'spark'
              ? '#FBBF24'
              : expression === 'swirl' || expression === 'curious'
                ? '#A78BFA'
                : '#8CE5C6'
          "
          stroke-width="1.4"
          stroke-dasharray="4 3"
          opacity="0.7"
        />
        <!-- Wisp Core -->
        <path
          d="M24 10 C31 12, 35 18, 34 26 C33 32, 28 36, 24 38 C20 36, 15 32, 14 26 C13 18, 17 12, 24 10 Z"
          fill="#181D2E"
          :stroke="
            expression === 'celebrate' || expression === 'spark'
              ? '#FBBF24'
              : expression === 'swirl' || expression === 'curious'
                ? '#A78BFA'
                : '#8CE5C6'
          "
          stroke-width="1.8"
        />
        <!-- Expressive Eyes -->
        <circle
          cx="20.5"
          cy="23"
          r="2"
          :fill="
            expression === 'celebrate' || expression === 'spark'
              ? '#FBBF24'
              : expression === 'swirl' || expression === 'curious'
                ? '#C4B5FD'
                : '#8CE5C6'
          "
        />
        <circle
          cx="27.5"
          cy="23"
          r="2"
          :fill="
            expression === 'celebrate' || expression === 'spark'
              ? '#FBBF24'
              : expression === 'swirl' || expression === 'curious'
                ? '#C4B5FD'
                : '#8CE5C6'
          "
        />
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
    transform: translateY(-3px);
  }
}

.wisp-idle {
  animation: wisp-bob 3s ease-in-out infinite;
}

.wisp-celebrate {
  animation: wisp-bob 0.8s ease-in-out infinite;
}

@media (prefers-reduced-motion: reduce) {
  .wisp-idle,
  .wisp-celebrate {
    animation: none !important;
  }
}
</style>
