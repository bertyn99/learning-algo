<script setup lang="ts">
import type { CosmeticSlot, MilestoneChestDefinition } from "#shared/engine/milestones";
import type { Direction } from "#shared/schemas/level.zod";
import { useTimeoutFn } from "@vueuse/core";
import { computed, onBeforeUnmount, onMounted, shallowRef } from "vue";
import { rollDailyMode, toLocalDateKey } from "#shared/engine/daily";
import {
  COSMETIC_CATALOG,
  getMilestoneChestForLevel,
  getZeigarnikSealHint,
} from "#shared/engine/milestones";
import { computeProgressStats } from "#shared/engine/progressMerge";
import { useI18n } from "vue-i18n";
import ChestUnsealModal from "~/components/game/ChestUnsealModal.vue";
import GameUtilityStrip from "~/components/game/GameUtilityStrip.vue";
import LumenHubStrip from "~/components/game/LumenHubStrip.vue";
import IsometricRobot from "~/components/game/assets/IsometricRobot.vue";
import { useGameAudio } from "~/composables/useGameAudio";
import { useLocalize } from "~/composables/useLocalize";
import { CAMPAIGN_LEVEL_COUNT } from "~/data/landingShowcase";
import { getWorldTheme, WORLD_LIST } from "~/data/worlds";
import { useGameStore } from "~/stores/game";
import { useProgressStore } from "~/stores/progress";

definePageMeta({ layout: "workspace" });

const gameStore = useGameStore();
const progressStore = useProgressStore();
useRobotsRule("noindex, nofollow");
const { localize } = useLocalize();
const { locale, t } = useI18n();

const isEn = computed(() => locale.value.startsWith("en"));

const todayDateKey = computed(() => toLocalDateKey());
const isDailyCleared = computed(() =>
  Boolean(progressStore.saveData.dailyHistory?.[todayDateKey.value]),
);
const todayDailyRoll = computed(() =>
  rollDailyMode(todayDateKey.value, progressStore.saveData.dailySalt ?? "default"),
);
const todayDailyModeLabel = computed(() => t(`blackBox.modes.${todayDailyRoll.value.mode}`));
const masteryRank = computed(() => progressStore.masteryRank);
const dueEcho = computed(() => progressStore.dueEchoReview(todayDateKey.value));
const echoClearedToday = computed(
  () => (progressStore.saveData.echoHistory?.[todayDateKey.value] ?? []).length,
);
const isDailyRitualComplete = computed(() => isDailyCleared.value && !dueEcho.value);

// Interactive Camp Pedestal state
const DIRECTIONS: readonly Direction[] = ["N", "E", "S", "W"];
const pedestalDirIndex = shallowRef(1); // Start facing E (front-right)
const pedestalHop = shallowRef(false);
const { start: startHopReset } = useTimeoutFn(
  () => {
    pedestalHop.value = false;
  },
  260,
  { immediate: false },
);
const showWardrobe = shallowRef(false);

const pedestalDir = computed<Direction>(() => DIRECTIONS[pedestalDirIndex.value] ?? "E");

function rotatePedestal(): void {
  pedestalDirIndex.value = (pedestalDirIndex.value + 1) % DIRECTIONS.length;
  pedestalHop.value = true;
  startHopReset();
  useGameAudio()?.play("turn", { pitchStep: pedestalDirIndex.value * 2 });
}

const equippedScarfColor = computed<string | null>(() => {
  const id = progressStore.saveData.equippedCosmetics?.scarf;
  return id ? (COSMETIC_CATALOG[id]?.colorHex ?? null) : null;
});

const equippedEyeColor = computed<string | null>(() => {
  const id = progressStore.saveData.equippedCosmetics?.eyes;
  return id ? (COSMETIC_CATALOG[id]?.colorHex ?? null) : null;
});

const hasEternalCrown = computed<boolean>(
  () => progressStore.saveData.equippedCosmetics?.crown === "crown-eternal",
);

// Active scrolled Sanctum + Soft-lock Dormant Veil overrides
const activeWorldId = shallowRef<string>(WORLD_LIST[0]?.id ?? "abyssal-sanctum");
const expandedDormantWorlds = shallowRef<string[]>([]);
const focusedNodeByWorld = shallowRef<Record<string, number>>({});

// Milestone Chest Unsealing Modal state
const unsealChest = shallowRef<MilestoneChestDefinition | null>(null);
const isChestModalOpen = shallowRef(false);

let sectionObserver: IntersectionObserver | null = null;

onMounted(async () => {
  if (!progressStore.loaded) {
    await progressStore.load();
  }
  progressStore.ensureDailySalt();

  if (typeof IntersectionObserver !== "undefined") {
    sectionObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = entry.target.getAttribute("data-world-id");
            if (id) activeWorldId.value = id;
          }
        }
      },
      { rootMargin: "-25% 0px -55% 0px", threshold: 0.01 },
    );
    for (const world of WORLD_LIST) {
      const el = document.getElementById(`world-${world.id}`);
      if (el) sectionObserver.observe(el);
    }
  }
});

onBeforeUnmount(() => {
  sectionObserver?.disconnect();
  sectionObserver = null;
});

const activeWorldAccent = computed<string>(() => getWorldTheme(activeWorldId.value).accentColor);

const frontierLevel = computed(() => {
  const sorted = gameStore.campaignLevels;
  return sorted.find((lvl) => !progressStore.getLevelProgress(lvl.id)) ?? sorted[sorted.length - 1];
});

// Precomputed per-world view-models
const worldSections = computed(() => {
  const frontierId = frontierLevel.value?.id;
  return WORLD_LIST.map((world) => {
    const rawLevels = gameStore.campaignLevels.filter((lvl) => lvl.worldId === world.id);
    const levels = rawLevels.map((level) => {
      const prog = progressStore.getLevelProgress(level.id);
      const badge = prog ? (prog.sealEarned ?? prog.runicSeals?.[0] ?? null) : null;
      return {
        level,
        stars: prog?.stars ?? 0,
        isCleared: Boolean(prog),
        isFrontier: level.id === frontierId,
        badge,
        zeigarnik: getZeigarnikSealHint(level, prog),
      };
    });

    const completed = levels.filter((item) => item.isCleared).length;
    const isUnlocked =
      world.id === "abyssal-sanctum" ||
      Boolean(progressStore.saveData.worlds[world.id]?.unlocked) ||
      completed > 0;
    const isVeiled = !isUnlocked && !expandedDormantWorlds.value.includes(world.id);
    const chestLevel = rawLevels[rawLevels.length - 1]?.id;
    const chest = chestLevel ? getMilestoneChestForLevel(chestLevel) : undefined;
    const chestCompleted = chest ? Boolean(progressStore.getLevelProgress(chest.levelId)) : false;
    const chestClaimed = chest
      ? progressStore.saveData.claimedChests.includes(chest.levelId)
      : false;

    const litRatio = rawLevels.length > 0 ? completed / rawLevels.length : 0;
    const defaultFocusIdx = Math.max(
      0,
      levels.findIndex((item) => !item.isCleared),
    );

    return {
      world,
      levels,
      completed,
      isUnlocked,
      isVeiled,
      chest,
      chestCompleted,
      chestClaimed,
      litRatio,
      defaultFocusIdx,
    };
  });
});

const totalCompleted = computed(
  () =>
    gameStore.campaignLevels.filter((lvl) => Boolean(progressStore.getLevelProgress(lvl.id)))
      .length,
);

const totalStars = computed(() => computeProgressStats(progressStore.saveData).totalStars);

const unlockedCosmeticsList = computed(() =>
  progressStore.saveData.unlockedCosmetics
    .map((id) => COSMETIC_CATALOG[id])
    .filter((item): item is NonNullable<typeof item> => Boolean(item)),
);

const unsealIsEquipped = computed<boolean>(() => {
  if (!unsealChest.value) return false;
  const item = COSMETIC_CATALOG[unsealChest.value.cosmeticId];
  if (!item) return false;
  return progressStore.saveData.equippedCosmetics?.[item.slot] === item.id;
});

// Subtle wave vertical offset per node index on desktop
const WAVE_OFFSETS = [
  "md:translate-y-0",
  "md:-translate-y-2.5",
  "md:translate-y-1.5",
  "md:-translate-y-2",
  "md:translate-y-2",
  "md:-translate-y-1",
] as const;

function trailTabIndex(worldId: string, idx: number, defaultIdx: number): number {
  const active = focusedNodeByWorld.value[worldId] ?? defaultIdx;
  return active === idx ? 0 : -1;
}

function handleTrailKeydown(event: KeyboardEvent, worldId: string, idx: number, total: number) {
  let nextIdx = idx;
  if (event.key === "ArrowRight") {
    nextIdx = (idx + 1) % total;
  } else if (event.key === "ArrowLeft") {
    nextIdx = (idx - 1 + total) % total;
  } else if (event.key === "Home") {
    nextIdx = 0;
  } else if (event.key === "End") {
    nextIdx = total - 1;
  } else {
    return;
  }
  event.preventDefault();
  focusedNodeByWorld.value = { ...focusedNodeByWorld.value, [worldId]: nextIdx };
  const targetEl = document.querySelector<HTMLElement>(
    `[data-world-id="${worldId}"] [data-trail-index="${nextIdx}"]`,
  );
  targetEl?.focus();
}

function toggleDormantWorld(worldId: string): void {
  if (expandedDormantWorlds.value.includes(worldId)) {
    expandedDormantWorlds.value = expandedDormantWorlds.value.filter((id) => id !== worldId);
  } else {
    expandedDormantWorlds.value = [...expandedDormantWorlds.value, worldId];
  }
}

function jumpToWorld(worldId: string): void {
  activeWorldId.value = worldId;
  useGameAudio()?.play("click");
  const el = document.getElementById(`world-${worldId}`);
  el?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function playNodeTap(worldIndex: number): void {
  useGameAudio()?.play("move", { pitchStep: worldIndex % 7 });
}

async function handleClaimChest(levelId: number): Promise<void> {
  const chest = getMilestoneChestForLevel(levelId);
  if (!chest) return;
  const res = await progressStore.claimMilestoneChest(levelId);
  if (res.ok) {
    unsealChest.value = chest;
    isChestModalOpen.value = true;
  }
}

async function handleToggleCosmetic(slot: CosmeticSlot, cosmeticId: string): Promise<void> {
  const current = progressStore.saveData.equippedCosmetics?.[slot];
  await progressStore.equipCosmetic(slot, current === cosmeticId ? undefined : cosmeticId);
  useGameAudio()?.play("crystal");
}

async function handleEquipFromModal(slot: CosmeticSlot, cosmeticId: string): Promise<void> {
  await progressStore.equipCosmetic(slot, cosmeticId);
  useGameAudio()?.play("crystal");
}
</script>

<template>
  <div class="relative min-h-screen bg-[#0E111B] text-stone-100">
    <!-- Subtle top radial glow tinted to the active scrolled Sanctum -->
    <div
      aria-hidden="true"
      class="pointer-events-none fixed inset-x-0 top-0 h-72 transition-[background] duration-500"
      :style="{
        background: `radial-gradient(ellipse 65% 100% at 50% 0%, ${activeWorldAccent}22, transparent 70%)`,
      }"
    />

    <!-- Top Bar -->
    <header class="sticky top-0 z-30 border-b border-[#252E4C] bg-[#0E111B]/95 backdrop-blur-md">
      <div
        class="mx-auto flex max-w-6xl items-center justify-between gap-2 sm:gap-4 px-3 py-2 sm:px-6 lg:py-2.5"
      >
        <div class="flex items-center gap-2 sm:gap-3 min-w-0">
          <NuxtLink
            to="/"
            class="inline-flex items-center gap-1.5 rounded-md border border-[#3E4C6E] bg-[#141928] px-2 py-1.5 sm:px-2.5 text-xs font-mono font-bold text-stone-200 hover:border-mint-300 transition-colors shrink-0"
          >
            <UIcon name="i-ph-arrow-left-bold" class="h-3.5 w-3.5" />
            <span class="max-sm:hidden">{{ isEn ? "Home" : "Accueil" }}</span>
          </NuxtLink>
          <h1
            class="font-display text-sm sm:text-base lg:text-lg font-bold tracking-wide text-stone-100 truncate"
          >
            {{ isEn ? "Winding Ruin Trail" : "Sentier des Sanctuaires" }}
          </h1>
        </div>

        <div class="flex shrink-0 items-center gap-2 text-[11px] font-mono font-bold tabular-nums">
          <!-- Desktop inline stats -->
          <div class="hidden lg:flex items-center gap-1.5">
            <span
              class="rounded-md border border-[#252E4C] bg-[#141928] px-2 py-1 text-mint-300"
              data-testid="worlds-progress-count"
            >
              {{ totalCompleted }}/{{ gameStore.campaignLevels.length }}
            </span>
            <span class="rounded-md border border-[#252E4C] bg-[#141928] px-2 py-1 text-amber-300">
              ★ {{ totalStars }}
            </span>
            <span class="rounded-md border border-[#252E4C] bg-[#141928] px-2 py-1 text-sky-300">
              🔥 {{ progressStore.saveData.streak.count }} · ❄
              {{ progressStore.saveData.streak.freezes }}
            </span>
            <span aria-hidden="true" class="mx-1 h-4 w-px bg-[#252E4C]" />
          </div>
          <GameUtilityStrip variant="stone" compact />
        </div>
      </div>

      <!-- Tablet / Mobile compact single-row stats bar -->
      <div
        class="lg:hidden mx-auto flex max-w-6xl items-center gap-1.5 px-3 pb-2 sm:px-6 text-[11px] font-mono font-bold tabular-nums overflow-x-auto no-scrollbar"
      >
        <span
          class="shrink-0 rounded-md border border-[#252E4C] bg-[#141928] px-2 py-0.5 text-mint-300"
        >
          {{ totalCompleted }}/{{ gameStore.campaignLevels.length }}
        </span>
        <span
          class="shrink-0 rounded-md border border-[#252E4C] bg-[#141928] px-2 py-0.5 text-amber-300"
        >
          ★ {{ totalStars }}
        </span>
        <span
          class="shrink-0 rounded-md border border-[#252E4C] bg-[#141928] px-2 py-0.5 text-sky-300"
        >
          🔥 {{ progressStore.saveData.streak.count }} · ❄
          {{ progressStore.saveData.streak.freezes }}
        </span>
      </div>

      <!-- Sticky 7-World Jump Rail -->
      <nav
        :aria-label="t('worldsHub.camp.jumpRailLabel')"
        class="border-t border-[#252E4C]/70 bg-[#0E111B]/90"
      >
        <div
          class="mx-auto flex max-w-6xl items-center gap-1.5 overflow-x-auto px-4 py-1.5 sm:px-6 no-scrollbar"
        >
          <button
            v-for="section in worldSections"
            :key="section.world.id"
            type="button"
            class="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-mono font-bold transition-colors cursor-pointer"
            :class="
              activeWorldId === section.world.id
                ? 'bg-[#181D2E] text-stone-100'
                : 'border-transparent bg-transparent text-stone-400 hover:bg-white/5 hover:text-stone-200'
            "
            :style="
              activeWorldId === section.world.id
                ? { borderColor: `${section.world.accentColor}99` }
                : undefined
            "
            @click="jumpToWorld(section.world.id)"
          >
            <span
              class="h-2 w-2 rounded-full"
              :style="{
                backgroundColor: section.world.accentColor,
                opacity: section.isUnlocked ? 1 : 0.4,
              }"
            />
            <span class="whitespace-nowrap">{{ localize(section.world.name) }}</span>
            <span class="text-stone-500 tabular-nums">
              {{ section.completed }}/{{ section.levels.length }}
            </span>
          </button>
        </div>
      </nav>
    </header>

    <main class="relative z-10 mx-auto max-w-6xl space-y-6 px-4 py-5 sm:px-6">
      <!-- Compact Sanctum Camp Banner (keeps World 1 visible above the fold) -->
      <section
        data-testid="sanctum-camp-banner"
        class="grid grid-cols-1 gap-4 lg:grid-cols-12 rounded-xl border-2 border-[#252E4C] bg-[#141928]/90 p-4 shadow-lg"
      >
        <!-- Left: Live Sprite Bot Pedestal + Mastery Rank + Wardrobe Toggle -->
        <div class="lg:col-span-7 flex flex-col gap-3">
          <div class="flex items-center gap-4">
            <button
              type="button"
              data-testid="camp-pedestal-btn"
              :title="t('worldsHub.camp.rotateHint')"
              :aria-label="t('worldsHub.camp.rotateHint')"
              class="group relative flex h-20 w-20 shrink-0 items-center justify-center rounded-xl border-2 border-[#3E4C6E] bg-[#0E111B] hover:border-mint-300/70 transition-colors cursor-pointer"
              @click="rotatePedestal"
            >
              <div
                class="relative h-16 w-16 transition-transform duration-200"
                :class="pedestalHop ? '-translate-y-1.5 scale-105' : 'group-hover:scale-105'"
              >
                <div class="absolute left-1/2 top-[72%]">
                  <IsometricRobot
                    :dir="pedestalDir"
                    :robot-mood="pedestalHop ? 'win' : 'idle'"
                    :scarf-color="equippedScarfColor"
                    :eye-color="equippedEyeColor"
                    :show-crown="hasEternalCrown"
                  />
                </div>
              </div>
              <span
                aria-hidden="true"
                class="absolute bottom-1 right-1 rounded bg-[#181D2E]/90 px-1 font-mono text-[9px] font-bold text-stone-400"
              >
                {{ pedestalDir }}
              </span>
            </button>

            <div data-testid="mastery-rank-card" class="min-w-0 flex-1 space-y-1.5">
              <div class="flex flex-wrap items-center gap-2">
                <span
                  class="rounded border border-[#252E4C] bg-[#0E111B] px-1.5 py-0.5 text-[10px] font-mono font-bold uppercase text-stone-300"
                >
                  {{ t("worldsHub.mastery.tier", { tier: masteryRank.current.tier }) }}
                </span>
                <h2
                  class="font-display text-sm sm:text-base font-bold truncate"
                  :style="{ color: masteryRank.current.colorHex }"
                >
                  {{ localize(masteryRank.current.title) }}
                </h2>
              </div>

              <p class="text-[11px] font-mono text-stone-400">
                {{ masteryRank.metrics.completedLevels }}/{{ CAMPAIGN_LEVEL_COUNT }}
                {{ t("worldsHub.mastery.levels") }} · {{ masteryRank.metrics.masteredConcepts }}/9
                {{ t("worldsHub.mastery.runes") }} · {{ masteryRank.metrics.bigOSeals }} Big-O
              </p>

              <div v-if="masteryRank.next" class="flex items-center gap-2.5">
                <div
                  class="h-1.5 flex-1 overflow-hidden rounded-full border border-[#252E4C] bg-[#0E111B]"
                >
                  <div
                    class="h-full rounded-full transition-all duration-300"
                    :style="{
                      width: `${Math.round(masteryRank.progressRatio * 100)}%`,
                      backgroundColor: masteryRank.current.colorHex,
                    }"
                  />
                </div>
                <span class="text-[10px] font-mono text-stone-400 tabular-nums">
                  {{ Math.round(masteryRank.progressRatio * 100) }}%
                </span>
              </div>
              <span
                v-else
                class="inline-block rounded-full border border-sky-300/60 bg-sky-300/15 px-2 py-0.5 text-[10px] font-mono font-bold uppercase text-sky-200"
              >
                {{ t("worldsHub.mastery.maxRank") }}
              </span>
            </div>
          </div>

          <!-- Wardrobe toggle & inline pills -->
          <div v-if="unlockedCosmeticsList.length > 0" data-testid="cosmetics-locker">
            <button
              type="button"
              class="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-amber-200 hover:text-amber-100 cursor-pointer"
              :aria-expanded="showWardrobe"
              @click="showWardrobe = !showWardrobe"
            >
              <UIcon name="i-ph-coat-hanger-bold" class="h-3.5 w-3.5" />
              <span>
                {{ showWardrobe ? t("worldsHub.camp.hideWardrobe") : t("worldsHub.camp.wardrobe") }}
                ({{ unlockedCosmeticsList.length }})
              </span>
            </button>

            <div v-if="showWardrobe" class="mt-2 flex flex-wrap gap-1.5">
              <button
                v-for="item in unlockedCosmeticsList"
                :key="item.id"
                type="button"
                class="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-mono font-bold transition-colors cursor-pointer"
                :class="
                  progressStore.saveData.equippedCosmetics?.[item.slot] === item.id
                    ? 'border-mint-300 bg-mint-300/15 text-mint-200'
                    : 'border-[#3E4C6E] bg-[#0E111B] text-stone-300 hover:border-stone-400'
                "
                @click="handleToggleCosmetic(item.slot, item.id)"
              >
                <span
                  class="h-2.5 w-2.5 rounded-full"
                  :style="{ backgroundColor: item.colorHex }"
                />
                <span>{{ localize(item.label) }}</span>
              </button>
            </div>
          </div>

          <LumenHubStrip />
        </div>

        <!-- Right: Continue Frontier + Compact Daily / Echo Strip -->
        <div
          class="lg:col-span-5 flex flex-col justify-between gap-2.5 lg:border-l lg:border-[#252E4C] lg:pl-4"
        >
          <NuxtLink
            v-if="frontierLevel"
            :to="`/play?level=${frontierLevel.id}`"
            data-testid="continue-frontier-btn"
            class="flex items-center justify-between gap-3 rounded-lg border-2 border-mint-300/70 bg-mint-300 px-3.5 py-2.5 text-[#0E111B] transition-colors hover:bg-mint-200"
          >
            <div class="min-w-0">
              <div class="font-display text-xs font-bold uppercase tracking-wider">
                {{ t("worldsHub.camp.continueFrontier") }}
              </div>
              <div class="truncate font-mono text-[11px] font-semibold opacity-80">
                {{ t("worldsHub.camp.continueLevel", { code: frontierLevel.code }) }} ·
                {{ localize(frontierLevel.title) }}
              </div>
            </div>
            <UIcon name="i-ph-play-fill" class="h-5 w-5 shrink-0" />
          </NuxtLink>

          <div class="flex flex-col gap-2">
            <!-- Compact Daily Ruin Trial -->
            <div
              data-testid="daily-trial-card"
              class="flex items-center justify-between gap-2.5 rounded-lg border border-violet-400/45 bg-gradient-to-r from-[#181D2E] to-[#1B1934] px-3 py-2"
            >
              <div class="flex items-center gap-2 min-w-0">
                <UIcon name="i-ph-ghost-bold" class="h-4 w-4 shrink-0 text-violet-300" />
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5">
                    <span class="font-display text-xs font-bold text-stone-100 truncate">
                      {{ t("worldsHub.daily.title") }}
                    </span>
                    <ClientOnly>
                      <span
                        v-if="isDailyCleared"
                        class="rounded-full border border-mint-300/60 bg-mint-300/15 px-1.5 py-0.2 text-[9px] font-mono font-bold text-mint-200"
                      >
                        ✓
                      </span>
                    </ClientOnly>
                  </div>
                  <p class="truncate text-[10px] font-mono text-stone-400">
                    <ClientOnly>
                      {{ todayDateKey }} · {{ todayDailyModeLabel }}
                      <template #fallback>—</template>
                    </ClientOnly>
                  </p>
                </div>
              </div>
              <NuxtLink
                to="/play?mode=daily"
                data-testid="daily-trial-play-btn"
                class="shrink-0 rounded-md border border-violet-300/70 bg-violet-400/20 px-2.5 py-1 text-[10px] font-display font-bold uppercase tracking-wider text-violet-100 hover:bg-violet-400/30 transition-colors"
              >
                {{ t("worldsHub.daily.play") }}
              </NuxtLink>
            </div>

            <!-- Compact Echo Review or Calm Closure -->
            <ClientOnly>
              <div
                v-if="dueEcho"
                data-testid="echo-review-card"
                class="flex items-center justify-between gap-2.5 rounded-lg border border-sky-400/45 bg-gradient-to-r from-[#141928] to-[#162238] px-3 py-2"
              >
                <div class="flex items-center gap-2 min-w-0">
                  <UIcon :name="dueEcho.definition.icon" class="h-4 w-4 shrink-0 text-sky-300" />
                  <div class="min-w-0">
                    <span class="font-display text-xs font-bold text-stone-100 truncate block">
                      {{ t("worldsHub.echo.title") }} · {{ localize(dueEcho.definition.label) }}
                    </span>
                    <span class="text-[10px] font-mono text-stone-400">
                      {{ t("worldsHub.echo.meta", { box: dueEcho.entry.box }) }}
                    </span>
                  </div>
                </div>
                <NuxtLink
                  :to="`/play?mode=echo&concept=${dueEcho.conceptId}`"
                  data-testid="echo-review-play-btn"
                  class="shrink-0 rounded-md border border-sky-300/70 bg-sky-400/20 px-2.5 py-1 text-[10px] font-display font-bold uppercase tracking-wider text-sky-100 hover:bg-sky-400/30 transition-colors"
                >
                  {{ t("worldsHub.echo.start") }}
                </NuxtLink>
              </div>
              <div
                v-else-if="isDailyRitualComplete"
                data-testid="daily-ritual-complete"
                class="flex items-center gap-2 rounded-lg border border-mint-300/35 bg-mint-300/5 px-3 py-1.5 text-[11px] font-mono text-mint-200"
              >
                <UIcon name="i-ph-moon-stars-bold" class="h-3.5 w-3.5 shrink-0" />
                <span>
                  {{
                    echoClearedToday > 0
                      ? t("worldsHub.ritual.completeWithEcho", { count: echoClearedToday })
                      : t("worldsHub.ritual.complete")
                  }}
                </span>
              </div>
            </ClientOnly>
          </div>
        </div>
      </section>

      <!-- Per-World Hybrid Trail Sections -->
      <section
        v-for="(section, worldIdx) in worldSections"
        :id="`world-${section.world.id}`"
        :key="section.world.id"
        :data-world-id="section.world.id"
        :data-testid="`world-section-${section.world.id}`"
        :style="{ '--world-accent': section.world.accentColor }"
        class="scroll-mt-40 lg:scroll-mt-28 rounded-xl border-2 border-[#252E4C] bg-[#141928]/85 p-5 shadow-lg transition-opacity"
        :class="section.isVeiled ? 'opacity-75' : ''"
      >
        <div class="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div class="flex items-center gap-3">
            <span
              class="h-3 w-3 rounded-full shrink-0"
              :style="{ backgroundColor: section.world.accentColor }"
            />
            <div>
              <div class="flex items-center gap-2">
                <h2 class="font-display text-lg font-bold text-stone-100">
                  {{ localize(section.world.name) }}
                </h2>
                <span
                  v-if="!section.isUnlocked"
                  class="rounded-full border border-[#3E4C6E] bg-[#0E111B] px-2 py-0.5 text-[9px] font-mono font-bold uppercase text-stone-400"
                >
                  {{ t("worldsHub.camp.dormantVeil") }}
                </span>
              </div>
              <p class="text-xs font-mono text-stone-400">
                {{ localize(section.world.subtitle) }}
              </p>
            </div>
          </div>

          <div class="flex items-center gap-2">
            <button
              v-if="!section.isUnlocked"
              type="button"
              :data-testid="`dormant-toggle-${section.world.id}`"
              class="rounded-full border border-[#3E4C6E] bg-[#0E111B] px-2.5 py-0.5 text-[10px] font-mono font-bold text-stone-300 hover:border-mint-300/60 hover:text-mint-200 transition-colors cursor-pointer"
              @click="toggleDormantWorld(section.world.id)"
            >
              {{
                section.isVeiled
                  ? t("worldsHub.camp.exploreAnyway")
                  : t("worldsHub.camp.hideDormant")
              }}
            </button>
            <span
              class="rounded-full border border-[#3E4C6E] bg-[#0E111B] px-2.5 py-0.5 text-[11px] font-mono font-bold tabular-nums text-stone-200"
            >
              {{ section.completed }}/{{ section.levels.length }}
            </span>
          </div>
        </div>

        <!-- Hybrid SVG Trail + Winding Level Nodes (always accessible via Soft-Lock toggle) -->
        <template v-if="!section.isVeiled">
          <div class="relative pt-1 pb-2">
            <!-- Decorative bioluminescent conduit line (desktop) -->
            <svg
              aria-hidden="true"
              viewBox="0 0 600 60"
              preserveAspectRatio="none"
              class="pointer-events-none absolute inset-x-6 top-1/2 hidden h-12 w-[calc(100%-3rem)] -translate-y-1/2 md:block"
            >
              <path
                d="M 0 30 Q 60 6, 120 34 T 240 26 T 360 36 T 480 24 T 600 30"
                fill="none"
                stroke="#252E4C"
                stroke-width="3"
                stroke-dasharray="6 6"
              />
              <path
                v-if="section.litRatio > 0"
                d="M 0 30 Q 60 6, 120 34 T 240 26 T 360 36 T 480 24 T 600 30"
                fill="none"
                :stroke="section.world.accentColor"
                stroke-width="3"
                stroke-linecap="round"
                pathLength="100"
                :stroke-dasharray="`${Math.round(section.litRatio * 100)} 100`"
                opacity="0.8"
              />
            </svg>

            <div class="relative grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
              <NuxtLink
                v-for="(item, idx) in section.levels"
                :key="item.level.id"
                :to="`/play?level=${item.level.id}`"
                :data-testid="`trail-node-${item.level.id}`"
                :data-trail-index="idx"
                :tabindex="trailTabIndex(section.world.id, idx, section.defaultFocusIdx)"
                class="group relative flex flex-col justify-between rounded-lg border-2 p-3 transition-all hover:-translate-y-0.5"
                :class="[
                  WAVE_OFFSETS[idx % WAVE_OFFSETS.length],
                  item.isFrontier
                    ? 'border-[var(--world-accent)] bg-[#0E111B] shadow-[0_0_20px_-4px_var(--world-accent)]'
                    : item.stars > 0
                      ? 'border-mint-300/50 bg-[#0E111B] hover:border-mint-300'
                      : 'border-[#252E4C] bg-[#0E111B]/85 hover:border-stone-400',
                ]"
                @click="playNodeTap(worldIdx)"
                @keydown="handleTrailKeydown($event, section.world.id, idx, section.levels.length)"
              >
                <!-- Zeigarnik "Almost Optimized" Badge -->
                <span
                  v-if="item.zeigarnik"
                  :data-testid="`zeigarnik-badge-${item.level.id}`"
                  class="absolute -top-2 -right-2 rounded-full border border-amber-300/80 bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-mono font-bold text-amber-200 shadow-[0_0_10px_rgba(251,191,36,0.45)]"
                >
                  -{{ item.zeigarnik.delta }}
                </span>

                <div class="flex items-center justify-between gap-1">
                  <span class="text-xs font-mono font-bold text-stone-300">
                    {{ item.level.code }}
                  </span>
                  <span
                    v-if="item.badge"
                    class="rounded bg-[#181D2E] px-1.5 py-0.5 text-[9px] font-mono font-bold uppercase text-mint-300"
                  >
                    {{ item.badge }}
                  </span>
                </div>

                <p class="mt-1.5 truncate text-xs font-display font-bold text-stone-100">
                  {{ localize(item.level.title) }}
                </p>

                <div class="mt-2 flex items-center gap-0.5 text-xs">
                  <span
                    v-for="s in 3"
                    :key="s"
                    :class="s <= item.stars ? 'text-amber-300' : 'text-stone-700'"
                  >
                    ★
                  </span>
                </div>
              </NuxtLink>
            </div>
          </div>

          <!-- Milestone Chest Node -->
          <div
            v-if="section.chest"
            :data-testid="`milestone-chest-${section.chest.levelId}`"
            class="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-2.5"
            :class="
              section.chestClaimed
                ? 'border-mint-300/35 bg-mint-300/5 text-mint-200'
                : section.chestCompleted
                  ? 'border-amber-300/70 bg-amber-400/10 text-amber-100 shadow-[0_0_20px_rgba(251,191,36,0.18)]'
                  : 'border-[#252E4C] bg-[#0E111B]/70 text-stone-400'
            "
          >
            <div class="flex items-center gap-2.5">
              <UIcon
                :name="section.chestClaimed ? 'i-ph-check-circle-bold' : 'i-ph-treasure-chest-bold'"
                class="h-5 w-5 shrink-0"
              />
              <div class="text-xs">
                <p class="font-display font-bold">
                  {{ localize(section.chest.label) }}
                </p>
                <p class="font-mono text-[10px] opacity-80">
                  +{{ section.chest.freezesGranted }} ❄ ·
                  {{
                    localize(COSMETIC_CATALOG[section.chest.cosmeticId]?.label) ||
                    section.chest.cosmeticId
                  }}
                </p>
              </div>
            </div>

            <UButton
              v-if="section.chestCompleted && !section.chestClaimed"
              :data-testid="`claim-chest-${section.chest.levelId}`"
              size="xs"
              color="primary"
              variant="solid"
              class="bg-amber-300 hover:bg-amber-200 text-[#0E111B] font-display font-bold uppercase tracking-wider text-[10px] cursor-pointer"
              @click="handleClaimChest(section.chest.levelId)"
            >
              {{ t("worldsHub.camp.openChest") }}
            </UButton>
            <span v-else class="text-[10px] font-mono font-bold uppercase tracking-wider">
              {{
                section.chestClaimed
                  ? isEn
                    ? "Claimed"
                    : "Réclamé"
                  : isEn
                    ? `Clear LVL ${section.chest.levelId}`
                    : `Terminer NVL ${section.chest.levelId}`
              }}
            </span>
          </div>
        </template>
      </section>
    </main>

    <!-- Physical Rune Pedestal Chest Unsealing Modal -->
    <ChestUnsealModal
      :open="isChestModalOpen"
      :chest="unsealChest"
      :equipped-scarf="equippedScarfColor"
      :equipped-eyes="equippedEyeColor"
      :show-crown="hasEternalCrown"
      :is-equipped="unsealIsEquipped"
      @close="isChestModalOpen = false"
      @equip="handleEquipFromModal"
    />
  </div>
</template>

<style scoped>
.no-scrollbar {
  scrollbar-width: none;
}
.no-scrollbar::-webkit-scrollbar {
  display: none;
}
</style>
