<script setup lang="ts">
import type { CosmeticSlot, MilestoneChestDefinition } from "#shared/engine/milestones";
import { computed, onBeforeUnmount, shallowRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { COSMETIC_CATALOG } from "#shared/engine/milestones";
import IsometricRobot from "~/components/game/assets/IsometricRobot.vue";
import { useGameAudio } from "~/composables/useGameAudio";
import { useLocalize } from "~/composables/useLocalize";
import { useOverlayStack } from "~/composables/useOverlayStack";
import { usePreferences } from "~/composables/usePreferences";

const props = defineProps<{
  open: boolean;
  chest: MilestoneChestDefinition | null;
  equippedScarf?: string | null;
  equippedEyes?: string | null;
  showCrown?: boolean;
  isEquipped?: boolean;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "equip", slot: CosmeticSlot, cosmeticId: string): void;
}>();

const { t } = useI18n();
const { localize } = useLocalize();
const overlayStack = useOverlayStack();
const prefs = usePreferences();

const phase = shallowRef<"windup" | "revealed">("revealed");
let windupTimer: ReturnType<typeof setTimeout> | null = null;

function clearTimer(): void {
  if (windupTimer !== null) {
    clearTimeout(windupTimer);
    windupTimer = null;
  }
}

function revealNow(): void {
  clearTimer();
  if (phase.value !== "revealed") {
    phase.value = "revealed";
    useGameAudio()?.play("badge");
  }
}

watch(
  () => props.open,
  (open) => {
    if (open) {
      overlayStack.push("chest-unseal-modal", () => emit("close"), {
        tier: "modal",
        managedByReka: true,
      });
      clearTimer();
      if (typeof window === "undefined" || prefs.prefersReducedMotion()) {
        phase.value = "revealed";
      } else {
        phase.value = "windup";
        useGameAudio()?.play("crystal");
        windupTimer = setTimeout(() => {
          revealNow();
        }, 320);
      }
    } else {
      clearTimer();
      overlayStack.pop("chest-unseal-modal");
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  clearTimer();
  overlayStack.pop("chest-unseal-modal");
});

const cosmetic = computed(() =>
  props.chest ? COSMETIC_CATALOG[props.chest.cosmeticId] : undefined,
);

const previewScarf = computed<string | null>(() => {
  if (cosmetic.value?.slot === "scarf") return cosmetic.value.colorHex;
  return props.equippedScarf ?? null;
});

const previewEyes = computed<string | null>(() => {
  if (cosmetic.value?.slot === "eyes") return cosmetic.value.colorHex;
  return props.equippedEyes ?? null;
});

const previewCrown = computed<boolean>(() => {
  if (cosmetic.value?.slot === "crown") return true;
  return Boolean(props.showCrown);
});

function handleEquip(): void {
  if (!cosmetic.value) return;
  emit("equip", cosmetic.value.slot, cosmetic.value.id);
}
</script>

<template>
  <UModal
    :open="open"
    :title="t('worldsHub.camp.chestTitle')"
    :ui="{
      overlay: 'bg-[#07090F]/85 backdrop-blur-sm',
      content:
        'max-w-sm rounded-xl border-2 border-amber-300/60 bg-[#141928] text-stone-100 shadow-[0_24px_60px_-12px_rgba(4,6,12,0.95)]',
      header: 'border-b border-[#252E4C]',
      title: 'text-stone-100 font-display font-bold tracking-wide',
      body: 'p-5',
    }"
    @update:open="(val) => !val && emit('close')"
  >
    <template #body>
      <div
        v-if="chest"
        data-testid="chest-unseal-modal"
        class="relative flex flex-col items-center text-center gap-4"
        @click="phase === 'windup' && revealNow()"
      >
        <!-- Rune Pedestal + Concentric SVG Burst -->
        <div
          class="relative flex h-36 w-36 items-center justify-center rounded-full border-2 bg-[#0E111B]"
          :class="
            phase === 'windup'
              ? 'border-amber-300/80 chest-windup cursor-pointer'
              : 'border-mint-300/60 shadow-[0_0_32px_rgba(140,229,198,0.28)]'
          "
        >
          <svg
            v-if="phase === 'revealed'"
            viewBox="0 0 120 120"
            aria-hidden="true"
            class="chest-burst pointer-events-none absolute inset-0 h-full w-full"
          >
            <circle
              cx="60"
              cy="60"
              r="34"
              fill="none"
              :stroke="cosmetic?.colorHex ?? '#FBBF24'"
              stroke-width="2"
              stroke-dasharray="6 6"
              opacity="0.7"
            />
            <circle
              cx="60"
              cy="60"
              r="50"
              fill="none"
              stroke="#8CE5C6"
              stroke-width="1.2"
              opacity="0.45"
            />
          </svg>

          <UIcon
            v-if="phase === 'windup'"
            name="i-ph-treasure-chest-bold"
            class="h-14 w-14 text-amber-300"
          />
          <div v-else class="relative h-24 w-24">
            <div class="absolute left-1/2 top-[72%] scale-110">
              <IsometricRobot
                dir="E"
                robot-mood="win"
                :scarf-color="previewScarf"
                :eye-color="previewEyes"
                :show-crown="previewCrown"
              />
            </div>
          </div>
        </div>

        <p v-if="phase === 'windup'" class="font-mono text-[11px] text-amber-200/80">
          {{ t("worldsHub.camp.chestSkip") }}
        </p>

        <template v-else>
          <div class="space-y-1">
            <h3 class="font-display text-base font-bold text-amber-200">
              {{ localize(chest.label) }}
            </h3>
            <p
              v-if="cosmetic"
              class="inline-flex items-center gap-2 font-mono text-xs text-stone-200"
            >
              <span
                class="h-2.5 w-2.5 rounded-full border border-white/30"
                :style="{ backgroundColor: cosmetic.colorHex }"
              />
              <span>{{ localize(cosmetic.label) }}</span>
            </p>
            <p class="font-mono text-xs font-bold text-sky-300">+{{ chest.freezesGranted }} ❄</p>
          </div>

          <div class="flex w-full items-center justify-center gap-2 pt-1">
            <UButton
              v-if="cosmetic"
              data-testid="chest-equip-btn"
              size="sm"
              :color="isEquipped ? 'neutral' : 'primary'"
              :variant="isEquipped ? 'outline' : 'solid'"
              class="font-display font-bold uppercase tracking-wider text-xs cursor-pointer"
              :disabled="isEquipped"
              @click="handleEquip"
            >
              {{ isEquipped ? t("worldsHub.camp.chestEquipped") : t("worldsHub.camp.chestEquip") }}
            </UButton>
            <UButton
              data-testid="chest-close-btn"
              size="sm"
              color="neutral"
              variant="outline"
              class="border-[#3E4C6E] font-display font-bold uppercase tracking-wider text-xs cursor-pointer"
              @click="emit('close')"
            >
              {{ t("worldsHub.camp.chestClose") }}
            </UButton>
          </div>
        </template>
      </div>
    </template>
  </UModal>
</template>

<style scoped>
@keyframes chest-vibrate {
  0%,
  100% {
    transform: translateX(0) scale(1);
  }
  25% {
    transform: translateX(-3px) scale(1.03);
  }
  50% {
    transform: translateX(3px) scale(1.05);
  }
  75% {
    transform: translateX(-2px) scale(1.02);
  }
}

@keyframes rune-burst {
  0% {
    opacity: 0;
    transform: scale(0.6) rotate(-25deg);
  }
  100% {
    opacity: 1;
    transform: scale(1) rotate(0deg);
  }
}

.chest-windup {
  animation: chest-vibrate 320ms ease-in-out both;
}

.chest-burst {
  animation: rune-burst 320ms var(--ease-spring, cubic-bezier(0.34, 1.56, 0.64, 1)) both;
}

@media (prefers-reduced-motion: reduce) {
  :global(html:not([data-motion="full"])) .chest-windup,
  :global(html:not([data-motion="full"])) .chest-burst {
    animation: none !important;
  }
}

:global(html[data-motion="reduced"]) .chest-windup,
:global(html[data-motion="reduced"]) .chest-burst {
  animation: none !important;
}
</style>
