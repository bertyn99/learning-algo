<script setup lang="ts">
import type { AchievementTier } from "#shared/engine/achievements";
import { computed, onMounted, ref } from "vue";
import { ACHIEVEMENT_CATALOG } from "#shared/engine/achievements";
import { computeProgressStats } from "#shared/engine/progressMerge";
import { useLocalize, useSafeI18n } from "~/composables/useLocalize";
import { useProgressStore } from "~/stores/progress";

const props = withDefaults(
  defineProps<{
    compact?: boolean;
  }>(),
  {
    compact: false,
  },
);

const FR_FALLBACK: Record<string, string> = {
  "achievements.buttonLabel": "Badges & Certificat",
  "achievements.modalTitle": "Sceaux & Maîtrise",
  "achievements.tabBadges": "Badges Runiques",
  "achievements.tabCertificate": "Certificat",
  "achievements.unlockedCount": "débloqués",
  "achievements.unlocked": "Débloqué",
  "achievements.locked": "Verrouillé",
  "achievements.certTitle": "Certificat de Maîtrise Algorithmique",
  "achievements.certSubtitle": "Décerné par le Sanctuaire d'Algorune à",
  "achievements.certDefaultName": "Apprenti Runique",
  "achievements.certNamePlaceholder": "Ton prénom ou pseudo",
  "achievements.certLockedTitle": "Certificat verrouillé",
  "achievements.certLockedDesc":
    "Termine au moins un sanctuaire complet (6 niveaux) pour débloquer ton Certificat de Maîtrise.",
  "achievements.certBrand": "ALGORUNE · SANCTUAIRE ALGORITHMIQUE",
  "achievements.certGrandTitle": "Grand Archimage — 40/40 Niveaux",
  "achievements.certWorldMaster": "Maître de Sanctuaire",
  "achievements.certStars": "Étoiles",
  "achievements.certScore": "Score total",
  "achievements.certBadges": "Badges",
  "achievements.certWorlds": "Sanctuaires maîtrisés",
  "achievements.downloadPng": "Télécharger PNG",
  "achievements.print": "Imprimer",
  "common.close": "Fermer",
};

const { t } = useSafeI18n(FR_FALLBACK);
const { localize, locale } = useLocalize();
const progressStore = useProgressStore();

const isOpen = ref(false);
const activeTab = ref<"badges" | "certificate">("badges");
const customCertName = ref("");

onMounted(() => {
  void progressStore.load();
});

const unlockedMap = computed<Map<string, string>>(() => {
  return new Map(progressStore.unlockedAchievements.map((a) => [a.id, a.unlockedAt]));
});

const unlockedCount = computed<number>(() => unlockedMap.value.size);
const totalCount = ACHIEVEMENT_CATALOG.length;

const stats = computed(() => computeProgressStats(progressStore.saveData));

const badgeRows = computed(() =>
  ACHIEVEMENT_CATALOG.map((badge) => {
    const unlocked = unlockedMap.value.has(badge.id);
    const { current, target } = badge.getProgress(progressStore.saveData);
    const percent = Math.min(100, Math.round((current / Math.max(1, target)) * 100));
    return { badge, unlocked, current, target, percent };
  }),
);

const masteredWorldBadges = computed<string[]>(() => {
  const worlds: Array<{ id: string; fr: string; en: string }> = [
    { id: "world_1_clear", fr: "Sanctuaire Abyssal", en: "Abyssal Sanctum" },
    { id: "world_2_clear", fr: "Forge de Braise", en: "Ember Forge" },
    { id: "world_3_clear", fr: "Observatoire Astral", en: "Astral Observatory" },
    { id: "world_4_clear", fr: "Caveau de Jade", en: "Sunken Jade Vault" },
    { id: "world_5_clear", fr: "Cavernes d'Écho", en: "Echo Caverns" },
    { id: "world_6_clear", fr: "Citadelle des Runes", en: "Runestone Citadel" },
    { id: "world_7_clear", fr: "Sanctuaire du Maître", en: "Master's Sanctum" },
  ];
  const isEn = locale.value.startsWith("en");
  return worlds.filter((w) => unlockedMap.value.has(w.id)).map((w) => (isEn ? w.en : w.fr));
});

const isGrandArchmage = computed<boolean>(() => unlockedMap.value.has("grand_archmage"));
const isCertificateUnlocked = computed<boolean>(() => masteredWorldBadges.value.length > 0);

const recipientName = computed<string>(() => {
  const manual = customCertName.value.trim();
  if (manual) return manual;
  if (progressStore.cloudUser?.username) return progressStore.cloudUser.username;
  return t("achievements.certDefaultName");
});

const formattedToday = computed<string>(() => {
  return new Intl.DateTimeFormat(locale.value.startsWith("en") ? "en-US" : "fr-FR", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date());
});

function tierClasses(tier: AchievementTier, unlocked: boolean): string {
  if (!unlocked) {
    return "border-[#252E4C] bg-[#0E111B]/70 text-stone-400";
  }
  switch (tier) {
    case "mythic":
      return "border-amber-300/75 bg-gradient-to-br from-amber-400/15 via-violet-500/15 to-mint-300/15 text-amber-200 shadow-[0_0_24px_-6px_rgba(251,191,36,0.45)]";
    case "gold":
      return "border-amber-300/55 bg-amber-400/10 text-amber-200";
    case "silver":
      return "border-sky-300/50 bg-sky-400/10 text-sky-200";
    case "bronze":
    default:
      return "border-mint-300/50 bg-mint-300/10 text-mint-200";
  }
}

function downloadCertificatePng(): void {
  if (typeof document === "undefined" || !isCertificateUnlocked.value) {
    return;
  }
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 800;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Deep Sanctum Background
  const bg = ctx.createLinearGradient(0, 0, 1200, 800);
  bg.addColorStop(0, "#0B0E17");
  bg.addColorStop(0.5, "#131A2D");
  bg.addColorStop(1, "#0B0E17");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 800);

  // Outer & Inner Ornate Borders
  ctx.strokeStyle = isGrandArchmage.value ? "#FBBF24" : "#8CE5C6";
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 36, 1128, 728);
  ctx.strokeStyle = "rgba(140, 229, 198, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(52, 52, 1096, 696);

  // Brand Header
  ctx.textAlign = "center";
  ctx.fillStyle = "#8CE5C6";
  ctx.font = "bold 24px monospace";
  ctx.fillText(t("achievements.certBrand"), 600, 120);

  // Main Title
  ctx.fillStyle = isGrandArchmage.value ? "#FDE68A" : "#FFFFFF";
  ctx.font = "bold 46px sans-serif";
  ctx.fillText(t("achievements.certTitle"), 600, 192);

  // Subtitle
  ctx.fillStyle = "#A8A29E";
  ctx.font = "22px sans-serif";
  ctx.fillText(t("achievements.certSubtitle"), 600, 255);

  // Recipient Name
  ctx.fillStyle = "#8CE5C6";
  ctx.font = "bold 56px sans-serif";
  ctx.fillText(recipientName.value, 600, 338);

  // Rank Pill
  ctx.fillStyle = isGrandArchmage.value ? "#FBBF24" : "#C4B5FD";
  ctx.font = "bold 24px monospace";
  ctx.fillText(
    isGrandArchmage.value ? t("achievements.certGrandTitle") : t("achievements.certWorldMaster"),
    600,
    396,
  );

  // Mastered Worlds
  ctx.fillStyle = "#E7E5E4";
  ctx.font = "20px sans-serif";
  ctx.fillText(
    `${t("achievements.certWorlds")}: ${masteredWorldBadges.value.join(" · ")}`,
    600,
    458,
  );

  // Stats Row
  const numberLocale = locale.value.startsWith("en") ? "en-US" : "fr-FR";
  const statBoxes = [
    { label: t("achievements.certStars"), value: `${stats.value.totalStars} / 120` },
    {
      label: t("achievements.certScore"),
      value: stats.value.totalPoints.toLocaleString(numberLocale),
    },
    { label: t("achievements.certBadges"), value: `${unlockedCount.value} / ${totalCount}` },
  ];
  statBoxes.forEach((box, idx) => {
    const cx = 280 + idx * 320;
    ctx.fillStyle = "rgba(255,255,255,0.04)";
    ctx.fillRect(cx - 125, 515, 250, 110);
    ctx.strokeStyle = "rgba(140,229,198,0.28)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx - 125, 515, 250, 110);

    ctx.fillStyle = "#8CE5C6";
    ctx.font = "bold 34px monospace";
    ctx.fillText(box.value, cx, 568);

    ctx.fillStyle = "#A8A29E";
    ctx.font = "16px sans-serif";
    ctx.fillText(box.label.toUpperCase(), cx, 604);
  });

  // Footer Date
  ctx.fillStyle = "#78716C";
  ctx.font = "18px monospace";
  ctx.fillText(`${formattedToday.value} · algorune.bertynboulikou.com`, 600, 706);

  const link = document.createElement("a");
  link.download = "algorune-mastery-certificate.png";
  link.href = canvas.toDataURL("image/png");
  link.click();
}

function printCertificate(): void {
  if (typeof window !== "undefined") {
    window.print();
  }
}
</script>

<template>
  <UButton
    data-testid="achievements-btn"
    icon="i-ph-trophy-bold"
    variant="ghost"
    color="neutral"
    size="xs"
    :aria-label="t('achievements.buttonLabel')"
    :title="t('achievements.buttonLabel')"
    class="relative justify-center rounded-full border cursor-pointer shrink-0 active:scale-[0.97] p-0"
    :class="[
      props.compact ? 'w-7 h-7 sm:w-8 sm:h-8 tap-target-expand' : 'w-9 h-9',
      unlockedCount > 0
        ? 'border-amber-300/50 bg-amber-300/10 text-amber-200 hover:border-amber-300 hover:bg-amber-300/20 active:bg-amber-300/10'
        : 'border-[#3E4C6E] bg-[#0E111B]/80 text-stone-300 hover:border-amber-300/60 hover:text-amber-200 hover:bg-[#0E111B]/80 active:bg-[#0E111B]/80',
    ]"
    :ui="{ leadingIcon: props.compact ? 'w-3.5 h-3.5 sm:w-4 sm:h-4' : 'w-4 h-4' }"
    @click="isOpen = true"
  >
    <span
      v-if="unlockedCount > 0"
      class="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-amber-300 text-[#0B0E17] font-mono text-[9px] font-bold flex items-center justify-center ring-2 ring-[#0E111B]"
    >
      {{ unlockedCount }}
    </span>
  </UButton>

  <UModal
    v-model:open="isOpen"
    :ui="{ content: 'bg-[#121726] border border-[#2C3757] sm:max-w-2xl' }"
  >
    <template #content>
      <div class="p-4 sm:p-5 text-stone-100 max-h-[85dvh] flex flex-col overflow-hidden">
        <!-- Header -->
        <div class="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-[#252E4C]">
          <div class="flex items-center gap-2">
            <div
              class="w-8 h-8 rounded-lg bg-amber-300/15 border border-amber-300/40 flex items-center justify-center text-amber-300"
            >
              <UIcon name="i-ph-trophy-bold" class="w-4 h-4" />
            </div>
            <div>
              <h2 class="font-display text-sm sm:text-base font-bold text-white">
                {{ t("achievements.modalTitle") }}
              </h2>
              <p class="font-mono text-[11px] text-amber-200/80">
                {{ unlockedCount }}/{{ totalCount }} {{ t("achievements.unlockedCount") }}
              </p>
            </div>
          </div>

          <button
            type="button"
            :aria-label="t('common.close')"
            class="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            @click="isOpen = false"
          >
            <UIcon name="i-ph-x-bold" class="w-4 h-4" />
          </button>
        </div>

        <!-- Tabs -->
        <div class="flex items-center gap-2 mb-4">
          <button
            type="button"
            data-testid="achievements-tab-badges"
            class="px-3 py-1.5 rounded-lg text-xs font-display font-bold uppercase tracking-wider border transition-colors cursor-pointer"
            :class="
              activeTab === 'badges'
                ? 'border-mint-300/60 bg-mint-300/15 text-mint-200'
                : 'border-[#252E4C] bg-[#0E111B] text-stone-400 hover:text-stone-200'
            "
            @click="activeTab = 'badges'"
          >
            <UIcon name="i-ph-medal-bold" class="w-3.5 h-3.5 inline mr-1 -mt-0.5" />
            {{ t("achievements.tabBadges") }}
          </button>

          <button
            type="button"
            data-testid="achievements-tab-certificate"
            class="px-3 py-1.5 rounded-lg text-xs font-display font-bold uppercase tracking-wider border transition-colors cursor-pointer"
            :class="
              activeTab === 'certificate'
                ? 'border-amber-300/60 bg-amber-300/15 text-amber-200'
                : 'border-[#252E4C] bg-[#0E111B] text-stone-400 hover:text-stone-200'
            "
            @click="activeTab = 'certificate'"
          >
            <UIcon name="i-ph-certificate-bold" class="w-3.5 h-3.5 inline mr-1 -mt-0.5" />
            {{ t("achievements.tabCertificate") }}
          </button>
        </div>

        <!-- Tab 1: Rune Badges Grid -->
        <div
          v-if="activeTab === 'badges'"
          class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 overflow-y-auto pr-1"
        >
          <div
            v-for="{ badge, unlocked, current, target, percent } in badgeRows"
            :key="badge.id"
            :data-testid="`badge-card-${badge.id}`"
            class="rounded-xl border p-3 transition-colors"
            :class="tierClasses(badge.tier, unlocked)"
          >
            <div class="flex items-start gap-2.5">
              <div
                class="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border"
                :class="
                  unlocked
                    ? 'border-current/40 bg-black/25'
                    : 'border-[#252E4C] bg-[#141928] text-stone-500'
                "
              >
                <UIcon :name="badge.icon" class="w-4.5 h-4.5" />
              </div>

              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between gap-1.5">
                  <span
                    class="font-display text-xs font-bold truncate"
                    :class="unlocked ? 'text-white' : 'text-stone-300'"
                  >
                    {{ localize(badge.title) }}
                  </span>
                  <UIcon
                    v-if="unlocked"
                    name="i-ph-check-circle-fill"
                    class="w-4 h-4 text-mint-300 shrink-0"
                  />
                </div>
                <p class="text-[11px] text-stone-400 leading-snug mt-0.5">
                  {{ localize(badge.description) }}
                </p>

                <!-- Progress bar -->
                <div class="mt-2">
                  <div class="flex items-center justify-between text-[10px] font-mono mb-0.5">
                    <span :class="unlocked ? 'text-mint-300' : 'text-stone-400'">
                      {{ unlocked ? t("achievements.unlocked") : t("achievements.locked") }}
                    </span>
                    <span class="text-stone-300">{{ current }}/{{ target }}</span>
                  </div>
                  <div class="h-1.5 rounded-full bg-[#0B0E17] overflow-hidden">
                    <div
                      class="h-full rounded-full transition-all duration-300"
                      :class="unlocked ? 'bg-mint-300' : 'bg-stone-500/60'"
                      :style="{ width: `${percent}%` }"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Tab 2: Mastery Certificate -->
        <div v-else class="overflow-y-auto pr-1">
          <div
            v-if="!isCertificateUnlocked"
            data-testid="certificate-locked"
            class="rounded-xl border border-[#252E4C] bg-[#0E111B]/80 p-6 text-center"
          >
            <UIcon name="i-ph-lock-key-bold" class="w-9 h-9 text-stone-500 mx-auto mb-2.5" />
            <h3 class="font-display text-sm font-bold text-stone-200 mb-1">
              {{ t("achievements.certLockedTitle") }}
            </h3>
            <p class="text-xs text-stone-400 max-w-md mx-auto">
              {{ t("achievements.certLockedDesc") }}
            </p>
            <p class="font-mono text-xs text-mint-300 mt-3">{{ stats.completedLevels }} / 6</p>
          </div>

          <div v-else data-testid="certificate-preview" class="flex flex-col gap-3">
            <!-- Optional Name Customization -->
            <div class="flex items-center gap-2">
              <input
                v-model="customCertName"
                type="text"
                maxlength="28"
                :placeholder="
                  progressStore.cloudUser?.username || t('achievements.certNamePlaceholder')
                "
                class="flex-1 rounded-lg border border-[#2C3757] bg-[#0B0E17] px-3 py-1.5 text-xs text-stone-100 placeholder:text-stone-500 focus:border-mint-300 focus:outline-none"
              />
              <UButton
                data-testid="certificate-download-btn"
                icon="i-ph-download-simple-bold"
                size="xs"
                color="primary"
                class="bg-mint-300 hover:bg-mint-200 text-[#0B0E17] font-display font-bold cursor-pointer"
                @click="downloadCertificatePng"
              >
                {{ t("achievements.downloadPng") }}
              </UButton>
              <UButton
                icon="i-ph-printer-bold"
                size="xs"
                color="neutral"
                variant="outline"
                class="border-[#3E4C6E] text-stone-200 hover:border-mint-300 cursor-pointer"
                @click="printCertificate"
              >
                {{ t("achievements.print") }}
              </UButton>
            </div>

            <!-- Certificate Card Preview -->
            <div
              class="algorune-printable-cert rounded-xl border-2 p-5 sm:p-6 text-center bg-gradient-to-br from-[#0B0E17] via-[#131A2D] to-[#0B0E17]"
              :class="isGrandArchmage ? 'border-amber-300/80' : 'border-mint-300/65'"
            >
              <p class="font-mono text-[10px] tracking-[0.22em] text-mint-300 uppercase mb-1.5">
                {{ t("achievements.certBrand") }}
              </p>
              <h3
                class="font-display text-lg sm:text-xl font-bold mb-1"
                :class="isGrandArchmage ? 'text-amber-200' : 'text-white'"
              >
                {{ t("achievements.certTitle") }}
              </h3>
              <p class="text-xs text-stone-400 mb-2">
                {{ t("achievements.certSubtitle") }}
              </p>
              <p class="font-display text-2xl sm:text-3xl font-bold text-mint-300 mb-1.5">
                {{ recipientName }}
              </p>
              <p
                class="inline-block px-2.5 py-0.5 rounded-full font-mono text-[11px] font-bold mb-3 border"
                :class="
                  isGrandArchmage
                    ? 'border-amber-300/60 bg-amber-300/15 text-amber-200'
                    : 'border-violet-300/50 bg-violet-400/15 text-violet-200'
                "
              >
                {{
                  isGrandArchmage
                    ? t("achievements.certGrandTitle")
                    : t("achievements.certWorldMaster")
                }}
              </p>

              <p class="text-xs text-stone-300 mb-4">
                {{ masteredWorldBadges.join(" · ") }}
              </p>

              <div class="grid grid-cols-3 gap-2 mb-4">
                <div class="rounded-lg border border-mint-300/20 bg-white/[0.03] p-2">
                  <div class="font-mono text-sm font-bold text-mint-300">
                    {{ stats.totalStars }}/120
                  </div>
                  <div class="text-[10px] text-stone-400 uppercase">
                    {{ t("achievements.certStars") }}
                  </div>
                </div>
                <div class="rounded-lg border border-mint-300/20 bg-white/[0.03] p-2">
                  <div class="font-mono text-sm font-bold text-mint-300">
                    {{ stats.totalPoints.toLocaleString() }}
                  </div>
                  <div class="text-[10px] text-stone-400 uppercase">
                    {{ t("achievements.certScore") }}
                  </div>
                </div>
                <div class="rounded-lg border border-mint-300/20 bg-white/[0.03] p-2">
                  <div class="font-mono text-sm font-bold text-mint-300">
                    {{ unlockedCount }}/{{ totalCount }}
                  </div>
                  <div class="text-[10px] text-stone-400 uppercase">
                    {{ t("achievements.certBadges") }}
                  </div>
                </div>
              </div>

              <p class="font-mono text-[10px] text-stone-500">
                {{ formattedToday }} · algorune.bertynboulikou.com
              </p>
            </div>
          </div>
        </div>
      </div>
    </template>
  </UModal>
</template>

<style>
@media print {
  body * {
    visibility: hidden !important;
  }
  .algorune-printable-cert,
  .algorune-printable-cert * {
    visibility: visible !important;
  }
  .algorune-printable-cert {
    position: fixed !important;
    inset: 24px !important;
    margin: auto !important;
    max-width: 900px !important;
    height: fit-content !important;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
}
</style>
