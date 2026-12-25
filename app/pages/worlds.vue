<script setup lang="ts">
import type { CosmeticSlot } from "#shared/engine/milestones";
import type { Level } from "#shared/schemas/level.zod";
import { computed, onMounted } from "vue";
import { rollDailyMode, toLocalDateKey } from "#shared/engine/daily";
import {
  COSMETIC_CATALOG,
  getMilestoneChestForLevel,
  getZeigarnikSealHint,
} from "#shared/engine/milestones";
import { computeProgressStats } from "#shared/engine/progressMerge";
import { useLocalize, useSafeI18n } from "~/composables/useLocalize";
import { WORLD_LIST } from "~/data/worlds";
import { useGameStore } from "~/stores/game";
import { useProgressStore } from "~/stores/progress";

const gameStore = useGameStore();
const progressStore = useProgressStore();
useRobotsRule("noindex, nofollow");
const { localize } = useLocalize();
const { locale, t } = useSafeI18n({
  "blackBox.modes.reverse_replay": "Replay Inversé",
  "blackBox.modes.veiled_sanctum": "Sanctuaire Voilé",
  "blackBox.modes.echo_probe": "Écho Sondeur",
  "worlds.mastery.tier": "Rang {tier}/8",
  "worlds.mastery.levels": "niveaux",
  "worlds.mastery.runes": "runes",
  "worlds.mastery.maxRank": "Rang Maximal",
  "worlds.daily.title": "Défi Quotidien · Boîte Noire",
  "worlds.daily.cleared": "Réussi",
  "worlds.daily.play": "Jouer le défi",
  "worlds.echo.title": "Rappel d’Écho",
  "worlds.echo.consolidate": "À consolider",
  "worlds.echo.due": "Rappel",
  "worlds.echo.meta": "Boîte {box}/5 · révision ciblée ~5 min",
  "worlds.echo.start": "Réviser",
  "worlds.ritual.complete":
    "Sanctuaire apaisé pour aujourd’hui — Défi réussi. Belle session quotidienne !",
  "worlds.ritual.completeWithEcho":
    "Sanctuaire apaisé pour aujourd’hui — Défi réussi + {count} Rappel d’Écho. Belle session quotidienne !",
});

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

onMounted(async () => {
  if (!progressStore.loaded) {
    await progressStore.load();
  }
  progressStore.ensureDailySalt();
});

const worldSections = computed(() =>
  WORLD_LIST.map((world) => {
    const levels = gameStore.campaignLevels.filter((lvl) => lvl.worldId === world.id);
    const completed = levels.filter((lvl) =>
      Boolean(progressStore.getLevelProgress(lvl.id)),
    ).length;
    const isUnlocked =
      world.id === "abyssal-sanctum" ||
      Boolean(progressStore.saveData.worlds[world.id]?.unlocked) ||
      completed > 0;
    const chestLevel = levels[levels.length - 1]?.id;
    const chest = chestLevel ? getMilestoneChestForLevel(chestLevel) : undefined;
    const chestCompleted = chest ? Boolean(progressStore.getLevelProgress(chest.levelId)) : false;
    const chestClaimed = chest
      ? progressStore.saveData.claimedChests.includes(chest.levelId)
      : false;

    return {
      world,
      levels,
      completed,
      isUnlocked,
      chest,
      chestCompleted,
      chestClaimed,
    };
  }),
);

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

function levelStars(levelId: number): number {
  return progressStore.getLevelProgress(levelId)?.stars ?? 0;
}

function levelBadge(level: Level): string | null {
  const prog = progressStore.getLevelProgress(level.id);
  if (!prog) return null;
  if (prog.sealEarned) return prog.sealEarned;
  return prog.runicSeals?.[0] ?? null;
}

function zeigarnikBadge(level: Level) {
  return getZeigarnikSealHint(level, progressStore.getLevelProgress(level.id));
}

async function handleClaimChest(levelId: number): Promise<void> {
  await progressStore.claimMilestoneChest(levelId);
}

async function handleToggleCosmetic(slot: CosmeticSlot, cosmeticId: string): Promise<void> {
  const current = progressStore.saveData.equippedCosmetics?.[slot];
  await progressStore.equipCosmetic(slot, current === cosmeticId ? undefined : cosmeticId);
}
</script>

<template>
  <div class="min-h-screen bg-[#0E111B] text-stone-100">
    <!-- Top Bar -->
    <header class="sticky top-0 z-30 border-b border-[#252E4C] bg-[#0E111B]/95 backdrop-blur-md">
      <div class="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div class="flex items-center gap-3">
          <NuxtLink
            to="/"
            class="inline-flex items-center gap-1.5 rounded-md border border-[#3E4C6E] bg-[#141928] px-2.5 py-1.5 text-xs font-mono font-bold text-stone-200 hover:border-mint-300 transition-colors"
          >
            <UIcon name="i-ph-arrow-left-bold" class="h-3.5 w-3.5" />
            <span>{{ isEn ? "Home" : "Accueil" }}</span>
          </NuxtLink>
          <h1 class="font-display text-lg font-bold tracking-wide text-stone-100 sm:text-xl">
            {{ isEn ? "Winding Ruin Trail" : "Sentier des Sanctuaires" }}
          </h1>
        </div>

        <div class="flex flex-wrap items-center gap-2 text-[11px] font-mono font-bold tabular-nums">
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
        </div>
      </div>
    </header>

    <main class="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
      <!-- Cosmetics Locker -->
      <section
        v-if="unlockedCosmeticsList.length > 0"
        data-testid="cosmetics-locker"
        class="rounded-xl border-2 border-[#252E4C] bg-[#141928]/90 p-4"
      >
        <div class="mb-3 flex items-center justify-between gap-2">
          <h2 class="font-display text-sm font-bold uppercase tracking-wider text-amber-200">
            {{ isEn ? "Sprite Bot Cosmetics" : "Cosmétiques du Robot" }}
          </h2>
          <span class="text-[11px] font-mono text-stone-400">
            {{ unlockedCosmeticsList.length }} {{ isEn ? "unlocked" : "débloqués" }}
          </span>
        </div>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="item in unlockedCosmeticsList"
            :key="item.id"
            type="button"
            class="inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-mono font-bold transition-colors cursor-pointer"
            :class="
              progressStore.saveData.equippedCosmetics?.[item.slot] === item.id
                ? 'border-mint-300 bg-mint-300/15 text-mint-200'
                : 'border-[#3E4C6E] bg-[#0E111B] text-stone-300 hover:border-stone-400'
            "
            @click="handleToggleCosmetic(item.slot, item.id)"
          >
            <span class="h-2.5 w-2.5 rounded-full" :style="{ backgroundColor: item.colorHex }" />
            <span>{{ localize(item.label) }}</span>
          </button>
        </div>
      </section>

      <!-- Archaeologist / Rune Researcher Mastery Rank Card -->
      <section
        data-testid="mastery-rank-card"
        class="flex flex-wrap items-center justify-between gap-4 rounded-xl border-2 border-[#252E4C] bg-[#141928]/90 p-4"
      >
        <div class="flex items-center gap-3 min-w-0">
          <div
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-2 bg-[#0E111B]"
            :style="{
              borderColor: `${masteryRank.current.colorHex}88`,
              color: masteryRank.current.colorHex,
            }"
          >
            <UIcon :name="masteryRank.current.icon" class="h-5 w-5" />
          </div>
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <span
                class="rounded bg-[#0E111B] border border-[#252E4C] px-1.5 py-0.5 text-[10px] font-mono font-bold uppercase text-stone-300"
              >
                {{ t("worlds.mastery.tier", { tier: masteryRank.current.tier }) }}
              </span>
              <h2
                class="font-display text-sm sm:text-base font-bold truncate"
                :style="{ color: masteryRank.current.colorHex }"
              >
                {{ localize(masteryRank.current.title) }}
              </h2>
            </div>
            <p class="mt-0.5 text-[11px] font-mono text-stone-400">
              {{ masteryRank.metrics.completedLevels }}/40 {{ t("worlds.mastery.levels") }} ·
              {{ masteryRank.metrics.masteredConcepts }}/9 {{ t("worlds.mastery.runes") }} ·
              {{ masteryRank.metrics.bigOSeals }} Big-O
            </p>
          </div>
        </div>

        <div v-if="masteryRank.next" class="w-full sm:w-56 space-y-1">
          <div class="flex items-center justify-between text-[10px] font-mono text-stone-400">
            <span class="truncate">{{ localize(masteryRank.next.title) }}</span>
            <span class="tabular-nums">{{ Math.round(masteryRank.progressRatio * 100) }}%</span>
          </div>
          <div class="h-2 w-full overflow-hidden rounded-full bg-[#0E111B] border border-[#252E4C]">
            <div
              class="h-full rounded-full transition-all duration-300"
              :style="{
                width: `${Math.round(masteryRank.progressRatio * 100)}%`,
                backgroundColor: masteryRank.current.colorHex,
              }"
            />
          </div>
        </div>
        <span
          v-else
          class="rounded-full border border-sky-300/60 bg-sky-300/15 px-3 py-1 text-[10px] font-mono font-bold uppercase text-sky-200"
        >
          {{ t("worlds.mastery.maxRank") }}
        </span>
      </section>

      <!-- Daily Ruin Trial (Black-Box) Entry Card -->
      <section
        data-testid="daily-trial-card"
        class="flex flex-wrap items-center justify-between gap-4 rounded-xl border-2 border-violet-400/45 bg-gradient-to-r from-[#181D2E] via-[#1B1934] to-[#141928] p-4 shadow-lg"
      >
        <div class="flex items-center gap-3 min-w-0">
          <div
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-violet-400/50 bg-violet-500/15 text-violet-200"
          >
            <UIcon name="i-ph-ghost-bold" class="h-5 w-5" />
          </div>
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <h2 class="font-display text-sm sm:text-base font-bold text-stone-100">
                {{ t("worlds.daily.title") }}
              </h2>
              <span
                v-if="isDailyCleared"
                class="rounded-full border border-mint-300/60 bg-mint-300/15 px-2 py-0.5 text-[10px] font-mono font-bold text-mint-200"
              >
                ✓ {{ t("worlds.daily.cleared") }}
              </span>
            </div>
            <p class="text-xs font-mono text-stone-400 truncate">
              {{ todayDateKey }} · {{ todayDailyModeLabel }}
            </p>
          </div>
        </div>

        <NuxtLink
          to="/play?mode=daily"
          data-testid="daily-trial-play-btn"
          class="inline-flex items-center gap-2 rounded-lg border border-violet-300/70 bg-violet-400/20 px-4 py-2 text-xs font-display font-bold uppercase tracking-wider text-violet-100 hover:bg-violet-400/30 transition-colors"
        >
          <UIcon name="i-ph-play-fill" class="h-3.5 w-3.5" />
          <span>{{ t("worlds.daily.play") }}</span>
        </NuxtLink>
      </section>

      <!-- Spaced Repetition Echo Review Card (1 targeted concept at a time) -->
      <section
        v-if="dueEcho"
        data-testid="echo-review-card"
        class="flex flex-wrap items-center justify-between gap-4 rounded-xl border-2 border-sky-400/45 bg-gradient-to-r from-[#141928] via-[#162238] to-[#141928] p-4"
      >
        <div class="flex items-center gap-3 min-w-0">
          <div
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-sky-400/50 bg-sky-500/15 text-sky-200"
          >
            <UIcon :name="dueEcho.definition.icon" class="h-5 w-5" />
          </div>
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <h2 class="font-display text-sm sm:text-base font-bold text-stone-100">
                {{ t("worlds.echo.title") }} ·
                {{ localize(dueEcho.definition.label) }}
              </h2>
              <span
                class="rounded-full border px-2 py-0.5 text-[10px] font-mono font-bold"
                :class="
                  dueEcho.reason === 'hesitation'
                    ? 'border-amber-300/60 bg-amber-400/15 text-amber-200'
                    : 'border-sky-300/60 bg-sky-400/15 text-sky-200'
                "
              >
                {{
                  dueEcho.reason === "hesitation"
                    ? t("worlds.echo.consolidate")
                    : t("worlds.echo.due")
                }}
              </span>
            </div>
            <p class="text-xs font-mono text-stone-400 truncate">
              {{ t("worlds.echo.meta", { box: dueEcho.entry.box }) }}
            </p>
          </div>
        </div>

        <NuxtLink
          :to="`/play?mode=echo&concept=${dueEcho.conceptId}`"
          data-testid="echo-review-play-btn"
          class="inline-flex items-center gap-2 rounded-lg border border-sky-300/70 bg-sky-400/20 px-4 py-2 text-xs font-display font-bold uppercase tracking-wider text-sky-100 hover:bg-sky-400/30 transition-colors"
        >
          <UIcon name="i-ph-arrows-clockwise-bold" class="h-3.5 w-3.5" />
          <span>{{ t("worlds.echo.start") }}</span>
        </NuxtLink>
      </section>

      <!-- Calm "Done for Today" Closure State -->
      <section
        v-else-if="isDailyRitualComplete"
        data-testid="daily-ritual-complete"
        class="flex items-center gap-3 rounded-xl border border-mint-300/35 bg-mint-300/5 px-4 py-3 text-xs font-mono text-mint-200"
      >
        <UIcon name="i-ph-moon-stars-bold" class="h-4 w-4 shrink-0" />
        <span>
          {{
            echoClearedToday > 0
              ? t("worlds.ritual.completeWithEcho", { count: echoClearedToday })
              : t("worlds.ritual.complete")
          }}
        </span>
      </section>

      <!-- World Trail Sections -->
      <section
        v-for="section in worldSections"
        :key="section.world.id"
        :data-testid="`world-section-${section.world.id}`"
        class="rounded-xl border-2 border-[#252E4C] bg-[#141928]/85 p-5 shadow-lg"
      >
        <div class="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div class="flex items-center gap-3">
            <span
              class="h-3 w-3 rounded-full shrink-0"
              :style="{ backgroundColor: section.world.accentColor }"
            />
            <div>
              <h2 class="font-display text-lg font-bold text-stone-100">
                {{ localize(section.world.name) }}
              </h2>
              <p class="text-xs font-mono text-stone-400">
                {{ localize(section.world.subtitle) }}
              </p>
            </div>
          </div>

          <span
            class="rounded-full border border-[#3E4C6E] bg-[#0E111B] px-2.5 py-0.5 text-[11px] font-mono font-bold tabular-nums text-stone-200"
          >
            {{ section.completed }}/{{ section.levels.length }}
          </span>
        </div>

        <!-- Winding Level Nodes -->
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
          <NuxtLink
            v-for="level in section.levels"
            :key="level.id"
            :to="`/play?level=${level.id}`"
            :data-testid="`trail-node-${level.id}`"
            class="group relative flex flex-col justify-between rounded-lg border-2 p-3 transition-all hover:-translate-y-0.5"
            :class="
              levelStars(level.id) > 0
                ? 'border-mint-300/50 bg-[#0E111B] hover:border-mint-300'
                : 'border-[#252E4C] bg-[#0E111B]/80 hover:border-stone-400'
            "
          >
            <!-- Zeigarnik "Almost Optimized" Badge -->
            <span
              v-if="zeigarnikBadge(level)"
              :data-testid="`zeigarnik-badge-${level.id}`"
              class="absolute -top-2 -right-2 rounded-full border border-amber-300/80 bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-mono font-bold text-amber-200 shadow-[0_0_10px_rgba(251,191,36,0.45)]"
            >
              -{{ zeigarnikBadge(level)?.delta }}
            </span>

            <div class="flex items-center justify-between gap-1">
              <span class="text-xs font-mono font-bold text-stone-300">
                {{ level.code }}
              </span>
              <span
                v-if="levelBadge(level)"
                class="rounded bg-[#181D2E] px-1.5 py-0.5 text-[9px] font-mono font-bold uppercase text-mint-300"
              >
                {{ levelBadge(level) }}
              </span>
            </div>

            <p class="mt-1.5 truncate text-xs font-display font-bold text-stone-100">
              {{ localize(level.title) }}
            </p>

            <div class="mt-2 flex items-center gap-0.5 text-xs">
              <span
                v-for="s in 3"
                :key="s"
                :class="s <= levelStars(level.id) ? 'text-amber-300' : 'text-stone-700'"
              >
                ★
              </span>
            </div>
          </NuxtLink>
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
            {{ isEn ? "Claim" : "Réclamer" }}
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
      </section>
    </main>
  </div>
</template>
