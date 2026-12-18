<script setup lang="ts">
import type { Level, Tile } from "#shared/schemas/level.zod";
import type { WorldId } from "#shared/schemas/world.zod";
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import IsometricRobot from "~/components/game/assets/IsometricRobot.vue";
import IsometricTile from "~/components/game/assets/IsometricTile.vue";
import { BASE_THICKNESS, HEIGHT_STEP } from "~/components/game/assets/tiles/tileVisuals";
import ProficiencySeal from "~/components/game/ProficiencySeal.vue";
import RuneMedallion from "~/components/game/RuneMedallion.vue";
import { useLocalize } from "~/composables/useLocalize";
import levelsData from "~/data/levels.json";
import { getWorldTheme } from "~/data/worlds";

const { locale, t } = useI18n();
const { localize } = useLocalize();
const isEn = computed(() => locale.value.startsWith("en"));

function tw(key: string): string {
  const translated = t(key);
  return translated === key ? key : translated;
}

const pageTitle = computed(() =>
  isEn.value
    ? `${t("app.title")} - Awaken the Ancient Algorithmic Sanctums`
    : `${t("app.title")} - Éveillez les Sanctuaires Algorithmiques`,
);

const pageDescription = computed(() =>
  isEn.value
    ? "Guide the Sprite Bot across isometric monolith ruins by inscribing sequences, loops, and conditional runes."
    : "Guidez le Sprite Bot à travers des ruines monolithiques isométriques en inscrivant séquences, boucles et runes conditionnelles.",
);

useHead({
  title: pageTitle,
});

useSeoMeta({
  title: pageTitle,
  description: pageDescription,
  ogTitle: pageTitle,
  ogDescription: pageDescription,
});

const LEVELS = levelsData as unknown as Level[];
const WORLD_ORDER: WorldId[] = [
  "abyssal-sanctum",
  "ember-forge",
  "astral-observatory",
  "sunken-jade",
];

/* --- Live isometric hero preview (renders a real campaign level) --- */

const TILE_W = 64;
const TILE_H = 32;
const HERO_LEVEL_ID = 3;

const heroLevel = computed<Level>(() => {
  const found = LEVELS.find((l) => l.id === HERO_LEVEL_ID);
  if (!found) throw new Error(`Hero level ${HERO_LEVEL_ID} not found`);
  return found;
});
const heroWorldId = computed<WorldId>(() => heroLevel.value.worldId ?? "astral-observatory");
const heroTheme = computed(() => getWorldTheme(heroWorldId.value));
const heroTileTheme = computed(() => ({
  accentColor: heroTheme.value.accentColor,
  tilePalette: heroTheme.value.tilePalette,
}));

const heroTiles = computed<Tile[]>(() =>
  [...heroLevel.value.layout].sort((a, b) => a.y - b.y || a.x - b.x),
);
const heroMaxHeight = computed(() =>
  heroLevel.value.layout.reduce((max, tile) => Math.max(max, tile.height || 0), 0),
);

function isoPos(x: number, y: number, height = 0) {
  return {
    x: (x - y) * (TILE_W / 2),
    y: (x + y) * (TILE_H / 2) - height * HEIGHT_STEP,
  };
}

function heroTileStyle(tile: Tile) {
  const p = isoPos(tile.x, tile.y);
  return {
    transform: `translate(${p.x}px, ${p.y}px)`,
    zIndex: Math.round((tile.x + tile.y) * 10 + (tile.height || 0)),
  };
}

const heroIsGoal = (x: number, y: number) =>
  heroLevel.value.goals.some((g) => g.x === x && g.y === y);

const heroIsStart = (x: number, y: number) =>
  heroLevel.value.start.x === x && heroLevel.value.start.y === y;

const heroRobotStyle = computed(() => {
  const start = heroLevel.value.start;
  const tile = heroLevel.value.layout.find((tl) => tl.x === start.x && tl.y === start.y);
  const height = tile?.height || 0;
  const p = isoPos(start.x, start.y, height);
  return {
    transform: `translate(${p.x + TILE_W / 2}px, ${p.y + TILE_H / 2}px)`,
    zIndex: Math.round((start.x + start.y) * 10 + height + 5),
  };
});

const heroSceneStyle = computed(() => {
  const size = heroLevel.value.gridSize;
  return {
    width: `${size * TILE_W + 28}px`,
    height: `${size * TILE_H + heroMaxHeight.value * HEIGHT_STEP + BASE_THICKNESS + 56}px`,
    transform: "scale(0.8)",
    transformOrigin: "center center",
  };
});

const sealChips = computed(() => [
  { seal: "O(1)" as const, color: "mint" as const, label: "Direct" },
  { seal: "O(n)" as const, color: "amber" as const, label: isEn.value ? "Loops" : "Boucles" },
  {
    seal: "O(log n)" as const,
    color: "violet" as const,
    label: isEn.value ? "Portals" : "Portails",
  },
]);

/* --- Content sections --- */

const stats = computed(() => [
  {
    value: String(WORLD_ORDER.length),
    label: isEn.value ? "Sanctums" : "Sanctuaires",
    cls: "text-mint-300",
  },
  { value: String(LEVELS.length), label: isEn.value ? "Levels" : "Niveaux", cls: "text-amber-300" },
  { value: "4", label: isEn.value ? "Rune families" : "Familles de runes", cls: "text-violet-300" },
  { value: "3", label: isEn.value ? "Big-O seals" : "Sceaux Big-O", cls: "text-emerald-300" },
]);

const howSteps = computed(() => [
  {
    icon: "i-ph-magnifying-glass-plus-duotone",
    box: "bg-mint-300/15 border-mint-300/40",
    text: "text-mint-300",
    title: isEn.value ? "1. Read the Ruins" : "1. Observez le Sanctuaire",
    desc: isEn.value
      ? "Inspect heights, crystal beacons, switches, and carved floor runes across the isometric grid."
      : "Repérez les hauteurs, balises de cristal, interrupteurs et runes gravées sur la grille isométrique.",
  },
  {
    icon: "i-ph-code-block-duotone",
    box: "bg-violet-400/15 border-violet-400/40",
    text: "text-violet-300",
    title: isEn.value ? "2. Inscribe Runes" : "2. Gravez les Runes",
    desc: isEn.value
      ? "Drag and nest sequence, loop, and conditional blocks within your command budget."
      : "Glissez et imbriquez séquences, boucles et conditions dans la limite d’instructions.",
  },
  {
    icon: "i-ph-sparkle-duotone",
    box: "bg-amber-400/15 border-amber-400/40",
    text: "text-amber-300",
    title: isEn.value ? "3. Awaken & Refine" : "3. Éveillez & Optimisez",
    desc: isEn.value
      ? "Run the Sprite Bot at your chosen pace and earn Big-O mastery seals."
      : "Lancez le Sprite Bot à votre rythme et décrochez les sceaux de maîtrise Big-O.",
  },
]);

const runeFamilies = computed(() => [
  {
    family: "sequence" as const,
    name: isEn.value ? "Sequence" : "Séquence",
    color: "border-rune-mint text-mint-300",
    dot: "bg-mint-300",
    desc: isEn.value
      ? "Move, turn, jump monoliths, and ignite crystal beacons step by step."
      : "Avancer, pivoter, bondir entre les dalles et éveiller les balises de cristal.",
  },
  {
    family: "loop" as const,
    name: isEn.value ? "Repeat Loops" : "Boucles Répéter",
    color: "border-rune-amber text-amber-300",
    dot: "bg-amber-400",
    desc: isEn.value
      ? "Compress long stone paths into clean O(n) rhythmic cycles."
      : "Condensez les longs chemins de pierre en cycles rythmiques O(n).",
  },
  {
    family: "condition" as const,
    name: isEn.value ? "Sensor Runes" : "Runes Capteurs",
    color: "border-rune-violet text-violet-300",
    dot: "bg-violet-400",
    desc: isEn.value
      ? "Branch dynamically on carved ○ △ ◇ ⬡ stone glyphs."
      : "Branchez vos instructions selon les glyphes gravés ○ △ ◇ ⬡.",
  },
  {
    family: "procedure" as const,
    name: isEn.value ? "Procedure P1" : "Procédure P1",
    color: "border-rune-emerald text-emerald-300",
    dot: "bg-emerald-400",
    desc: isEn.value
      ? "Encapsulate reusable rituals and master recursive patterns."
      : "Encapsulez des rituels réutilisables et maîtrisez la récursivité.",
  },
]);

const worldCards = computed(() =>
  WORLD_ORDER.map((id) => {
    const theme = getWorldTheme(id);
    const level = LEVELS.find((l) => l.worldId === id);
    return {
      id,
      accent: theme.accentColor,
      secondary: theme.secondaryColor,
      subtitle: tw(`worlds.${id}.subtitle`),
      name: tw(`worlds.${id}.name`),
      description: tw(`worlds.${id}.description`),
      levelId: level?.id,
      levelTitle: level ? localize(level.title) : "",
    };
  }),
);

const pad2 = (n: number | undefined) => String(n ?? 0).padStart(2, "0");
</script>

<template>
  <div class="landing-page relative overflow-x-hidden text-stone-100">
    <!-- Hero Section -->
    <UPageHero
      orientation="horizontal"
      :ui="{
        container: 'max-w-6xl py-16 lg:py-24 gap-12',
        title: 'text-4xl sm:text-5xl lg:text-6xl leading-[1.08] text-stone-50',
        description: 'text-lg sm:text-lg text-stone-300 max-w-xl',
        footer: 'mt-8',
        links: 'gap-3',
      }"
    >
      <template #headline>
        <UBadge
          variant="outline"
          color="neutral"
          size="lg"
          class="bg-[#181D2E] border-[#252E4C] text-mint-300 font-mono text-xs"
        >
          <template #leading>
            <span class="w-2 h-2 rounded-full bg-mint-300 pulse-dot" />
          </template>
          {{ isEn ? "MYSTIC ALGORITHMIC SANCTUMS" : "SANCTUAIRES ALGORITHMIQUES" }}
        </UBadge>
      </template>

      <template #title>
        <span class="block">
          {{ isEn ? "Master the logic of code," : "Maîtrisez la logique du code," }}
        </span>
        <span class="block text-mint-300">
          {{ isEn ? "one carved stone at a time." : "une dalle runique à la fois." }}
        </span>
      </template>

      <template #description>
        {{
          isEn
            ? "Guide the Sprite Bot across forgotten bioluminescent monolith ruins. You cannot steer directly — inscribe algorithmic runes to awaken every crystal beacon."
            : "Guidez le Sprite Bot à travers d’anciens sanctuaires bioluminescents. Vous ne le pilotez pas directement : gravez vos runes algorithmiques pour éveiller chaque balise de cristal."
        }}
      </template>

      <template #links>
        <UButton
          to="/play"
          size="xl"
          icon="i-ph-play-fill"
          class="bg-mint-300 hover:bg-mint-200 text-[#0E111B] font-display font-bold px-7 border-b-[3px] border-mint-500"
        >
          {{ isEn ? "Enter the Sanctum" : "Entrer dans le Sanctuaire" }}
        </UButton>
        <UButton
          to="/builder"
          size="xl"
          variant="outline"
          color="neutral"
          icon="i-ph-cube-transparent-bold"
          class="border-[#3E4C6E] bg-[#181D2E] hover:border-violet-400 text-stone-100 font-display font-semibold px-6"
        >
          {{ isEn ? "Level Builder" : "Constructeur" }}
        </UButton>
      </template>

      <!-- Live isometric preview of a real campaign level -->
      <UCard
        variant="outline"
        class="w-full max-w-md justify-self-center rounded-3xl border-2 border-[#252E4C] bg-[#181D2E] shadow-[0_12px_30px_-12px_rgba(7,9,15,0.75)]"
        :ui="{ body: 'p-6 sm:p-8' }"
      >
        <div class="flex items-center justify-between mb-4 gap-2">
          <UBadge
            variant="soft"
            color="neutral"
            size="sm"
            class="bg-[#0E111B] font-mono text-[11px] text-stone-400"
          >
            LVL {{ pad2(heroLevel.id) }} // {{ tw(`worlds.${heroWorldId}.name`).toUpperCase() }}
          </UBadge>
          <span class="text-xs font-mono text-mint-300">○ △ ◇ ⬡</span>
        </div>

        <div
          class="relative h-56 flex items-center justify-center rounded-2xl bg-[#0E111B] border border-[#252E4C] overflow-hidden"
        >
          <div
            class="absolute inset-0"
            :style="{
              background: `radial-gradient(ellipse 62% 55% at 50% 42%, ${heroTheme.viewportGlow}, transparent 72%)`,
            }"
          />
          <div class="relative" :style="heroSceneStyle">
            <div
              v-for="tile in heroTiles"
              :key="`${tile.x}-${tile.y}`"
              class="absolute pointer-events-none"
              :style="heroTileStyle(tile)"
            >
              <IsometricTile
                :tile="tile"
                :theme="heroTileTheme"
                :is-goal="heroIsGoal(tile.x, tile.y)"
                :is-lit="heroIsGoal(tile.x, tile.y)"
                :start-dir="heroIsStart(tile.x, tile.y) ? heroLevel.start.dir : null"
              />
            </div>
            <div class="absolute pointer-events-none" :style="heroRobotStyle">
              <div class="hero-robot">
                <IsometricRobot :dir="heroLevel.start.dir" :accent-color="heroTheme.accentColor" />
              </div>
            </div>
          </div>
        </div>

        <p class="mt-3 text-[11px] font-mono text-stone-400 truncate">
          {{ localize(heroLevel.title) }} — {{ localize(heroLevel.description) }}
        </p>

        <div class="grid grid-cols-3 gap-2 mt-3">
          <div
            v-for="chip in sealChips"
            :key="chip.seal"
            class="p-2.5 rounded-xl bg-[#0E111B] border border-[#252E4C] flex flex-col items-center gap-1"
          >
            <ProficiencySeal :seal="chip.seal" size="sm" />
            <UBadge :color="chip.color" variant="soft" size="sm" class="font-mono font-bold">
              {{ chip.seal }}
            </UBadge>
            <div class="text-[10px] text-stone-400">
              {{ chip.label }}
            </div>
          </div>
        </div>
      </UCard>
    </UPageHero>

    <USeparator icon="i-ph-compass-bold" class="text-[#252E4C]/70" />

    <!-- Stats Strip -->
    <section>
      <UContainer class="max-w-6xl">
        <div class="grid grid-cols-2 md:grid-cols-4">
          <div v-for="s in stats" :key="s.label" class="py-5 px-2 text-center">
            <div class="font-display text-2xl sm:text-3xl font-bold" :class="s.cls">
              {{ s.value }}
            </div>
            <div class="text-[11px] font-mono text-stone-400 mt-1 uppercase tracking-wider">
              {{ s.label }}
            </div>
          </div>
        </div>
      </UContainer>
    </section>

    <USeparator icon="i-ph-compass-bold" class="text-[#252E4C]/70" />

    <!-- How It Works Section -->
    <UPageSection
      :title="isEn ? 'How the Sanctums Work' : 'Comment fonctionnent les Sanctuaires'"
      :description="
        isEn
          ? 'Three clear steps from observation to algorithmic mastery.'
          : 'Trois étapes claires, de l’observation à la maîtrise algorithmique.'
      "
      :ui="{
        container: 'max-w-6xl py-16 gap-10',
        title: 'text-2xl sm:text-3xl lg:text-3xl font-display text-stone-50',
        description: 'text-stone-400 text-sm sm:text-base',
      }"
    >
      <UPageGrid class="gap-6">
        <UCard
          v-for="step in howSteps"
          :key="step.title"
          variant="outline"
          class="rounded-2xl border-2 border-[#252E4C] bg-[#181D2E]"
          :ui="{ body: 'p-6' }"
        >
          <div
            class="w-11 h-11 rounded-xl border flex items-center justify-center"
            :class="[step.box, step.text]"
          >
            <UIcon :name="step.icon" class="w-6 h-6" />
          </div>
          <h3 class="text-lg font-display font-bold text-stone-100 mt-3">
            {{ step.title }}
          </h3>
          <p class="text-sm text-stone-300 leading-relaxed mt-1.5">
            {{ step.desc }}
          </p>
        </UCard>
      </UPageGrid>
    </UPageSection>

    <USeparator icon="i-ph-compass-bold" class="text-[#252E4C]/70" />

    <!-- Algorithmic Rune Families -->
    <UPageSection :ui="{ container: 'max-w-6xl py-16 gap-10' }">
      <template #header>
        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 class="text-2xl sm:text-3xl font-display font-bold text-stone-50 tracking-tight">
              {{ isEn ? "Algorithmic Rune Families" : "Familles de Runes Algorithmiques" }}
            </h2>
            <p class="text-stone-400 text-sm mt-1">
              {{
                isEn
                  ? "Colorblind-safe geometry paired with tactile carved-stone blocks."
                  : "Des formes géométriques accessibles associées à des blocs de pierre gravée."
              }}
            </p>
          </div>
          <span class="text-xs font-mono text-stone-400">○ △ ◇ ⬡</span>
        </div>
      </template>

      <UPageGrid class="sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <UCard
          v-for="family in runeFamilies"
          :key="family.name"
          variant="outline"
          class="rounded-2xl border-[#252E4C] bg-[#181D2E]"
          :class="family.color"
          :ui="{ body: 'p-5' }"
        >
          <div class="flex items-center justify-between mb-3">
            <RuneMedallion :family="family.family" size="md" />
            <span class="w-2.5 h-2.5 rounded-full" :class="family.dot" />
          </div>
          <h3 class="font-display font-bold text-base text-stone-100 mb-1.5">
            {{ family.name }}
          </h3>
          <p class="text-xs text-stone-300 leading-relaxed">
            {{ family.desc }}
          </p>
        </UCard>
      </UPageGrid>
    </UPageSection>

    <USeparator icon="i-ph-compass-bold" class="text-[#252E4C]/70" />

    <!-- Four Sanctums Campaign Showcase -->
    <UPageSection :ui="{ container: 'max-w-6xl py-16 gap-10' }">
      <template #header>
        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 class="text-2xl sm:text-3xl font-display font-bold text-stone-50 tracking-tight">
              {{ isEn ? "Four Sanctums, One Journey" : "Quatre Sanctuaires, un Périple" }}
            </h2>
            <p class="text-stone-400 text-sm mt-1">
              {{
                isEn
                  ? "Each world hides a level in its own bioluminescent palette — enter directly from its slab."
                  : "Chaque monde cache un niveau dans sa propre palette bioluminescente — entrez directement depuis sa dalle."
              }}
            </p>
          </div>
          <span class="text-xs font-mono text-stone-400">01 → 04</span>
        </div>
      </template>

      <UPageGrid class="sm:grid-cols-2 gap-4">
        <UPageCard
          v-for="card in worldCards"
          :key="card.id"
          :to="`/play?level=${card.levelId}`"
          :aria-label="card.name"
          variant="naked"
          class="group rounded-2xl border-2 bg-[#181D2E] overflow-hidden transition-transform duration-300 hover:-translate-y-1 hover:bg-[#181D2E]"
          :style="{ borderColor: `${card.accent}66` }"
          :ui="{ container: 'p-5 sm:p-6' }"
        >
          <div
            class="absolute inset-x-0 top-0 h-[3px]"
            :style="{ background: `linear-gradient(90deg, ${card.accent}, ${card.secondary})` }"
          />
          <div class="flex items-center justify-between mb-3 gap-2">
            <span class="text-[11px] font-mono truncate" :style="{ color: card.accent }">
              {{ card.subtitle.toUpperCase() }}
            </span>
            <UIcon
              name="i-ph-arrow-right-bold"
              class="w-4 h-4 shrink-0 text-stone-500 transition-colors group-hover:text-stone-100"
            />
          </div>
          <h3 class="font-display font-bold text-lg text-stone-100 mb-1">
            {{ card.name }}
          </h3>
          <p class="text-xs text-stone-300 leading-relaxed mb-4">
            {{ card.description }}
          </p>
          <UBadge
            variant="subtle"
            color="neutral"
            size="sm"
            class="max-w-full bg-[#0E111B] ring-1 ring-[#252E4C] font-mono text-[11px] text-stone-300"
          >
            <template #leading>
              <span
                class="w-1.5 h-1.5 rounded-full shrink-0"
                :style="{ background: card.accent }"
              />
            </template>
            <span class="truncate"
              >{{ isEn ? "LEVEL" : "NIVEAU" }} {{ pad2(card.levelId) }} —
              {{ card.levelTitle }}</span
            >
          </UBadge>
        </UPageCard>
      </UPageGrid>
    </UPageSection>

    <!-- Bottom CTA -->
    <UPageCTA
      variant="outline"
      :title="isEn ? 'Ready to light the first crystal?' : 'Prêt à allumer le premier cristal ?'"
      :description="
        isEn
          ? 'Start in the Abyssal Sanctum and progress through Ember Forge, Astral Observatory, and Sunken Jade.'
          : 'Commencez dans le Sanctuaire Abyssal et explorez la Forge de Braise, l’Observatoire Astral et le Jade Englouti.'
      "
      class="mb-16 rounded-3xl bg-[#181D2E] ring-2 ring-[#252E4C]"
      :ui="{
        container: 'max-w-6xl px-6 py-14 sm:px-12 sm:py-16',
        title: 'text-2xl sm:text-4xl font-display text-stone-50',
        description: 'text-stone-300 max-w-xl mx-auto text-sm sm:text-base',
        footer: 'mt-8',
        links: 'justify-center gap-3',
      }"
    >
      <template #links>
        <UButton
          to="/play"
          size="xl"
          icon="i-ph-play-fill"
          class="bg-mint-300 hover:bg-mint-200 text-[#0E111B] font-display font-bold px-8 border-b-[3px] border-mint-500"
        >
          {{ isEn ? "Start Playing" : "Commencer à jouer" }}
        </UButton>
        <UButton
          to="/builder"
          size="xl"
          variant="outline"
          color="neutral"
          icon="i-ph-cube-transparent-bold"
          class="border-[#3E4C6E] bg-[#181D2E] hover:border-violet-400 text-stone-100 font-display font-semibold px-6"
        >
          {{ isEn ? "Build Your Own Level" : "Créez votre niveau" }}
        </UButton>
      </template>
    </UPageCTA>
  </div>
</template>

<style scoped>
@keyframes hero-float {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-6px);
  }
}

.hero-robot {
  animation: hero-float 3.4s ease-in-out infinite;
}

@keyframes dot-pulse {
  0%,
  100% {
    box-shadow: 0 0 0 0 rgba(140, 229, 198, 0.45);
  }
  50% {
    box-shadow: 0 0 0 6px rgba(140, 229, 198, 0);
  }
}

.pulse-dot {
  animation: dot-pulse 2.2s ease-out infinite;
}

@media (prefers-reduced-motion: reduce) {
  .hero-robot,
  .pulse-dot {
    animation: none;
  }
}
</style>
