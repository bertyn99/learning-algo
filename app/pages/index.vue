<script setup lang="ts">
import type { Level, Tile } from "#shared/schemas/level.zod";
import type { WorldId } from "#shared/schemas/world.zod";
import type { Directive } from "vue";
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import SpriteBotFace from "~/components/SpriteBotFace.vue";
import IsometricRobot from "~/components/game/assets/IsometricRobot.vue";
import IsometricTile from "~/components/game/assets/IsometricTile.vue";
import { BASE_THICKNESS, HEIGHT_STEP } from "~/components/game/assets/tiles/tileVisuals";
import ProficiencySeal from "~/components/game/ProficiencySeal.vue";
import RuneMedallion from "~/components/game/RuneMedallion.vue";
import { useLocalize } from "~/composables/useLocalize";
import { usePreferences } from "~/composables/usePreferences";
import {
  CAMPAIGN_LEVEL_COUNT,
  HERO_SHOWCASE_LEVEL,
  WORLD_ENTRY_STUBS,
} from "~/data/landingShowcase";
import { getWorldTheme } from "~/data/worlds";
import { useProgressStore } from "~/stores/progress";

const progressStore = useProgressStore();
const completedCount = computed(() => Object.keys(progressStore.saveData.levels).length);
const totalStars = computed(() =>
  Object.values(progressStore.saveData.levels).reduce((acc, item) => acc + item.stars, 0),
);
const continueLevelId = computed(() => {
  const ids = Object.keys(progressStore.saveData.levels)
    .map(Number)
    .filter((n) => Number.isFinite(n) && n < 90);
  if (ids.length === 0) return 1;
  const maxCompleted = Math.max(...ids);
  return Math.min(40, maxCompleted + 1);
});

const { locale, t } = useI18n();
const { localize } = useLocalize();
const isEn = computed(() => locale.value.startsWith("en"));

const pageTitle = computed(() =>
  isEn.value
    ? "Algorune - Awaken the Ancient Algorithmic Sanctums"
    : "Algorune - Éveillez les Sanctuaires Algorithmiques",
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
  ogType: "website",
  twitterCard: "summary_large_image",
});

useSchemaOrg([
  defineWebSite({
    name: "Algorune",
    description: pageDescription,
  }),
  defineWebPage({
    name: pageTitle,
    description: pageDescription,
  }),
]);

const WORLD_ORDER: WorldId[] = WORLD_ENTRY_STUBS.map((stub) => stub.worldId);

/* --- Live isometric hero preview (renders a real campaign level) --- */

const TILE_W = 64;
const TILE_H = 32;

const heroLevel: Level = HERO_SHOWCASE_LEVEL;
const heroWorldId = computed<WorldId>(() => heroLevel.worldId ?? "astral-observatory");
const heroTheme = computed(() => getWorldTheme(heroWorldId.value));
const heroTileTheme = computed(() => ({
  accentColor: heroTheme.value.accentColor,
  tilePalette: heroTheme.value.tilePalette,
}));

const heroTiles = computed<Tile[]>(() =>
  [...heroLevel.layout].sort((a, b) => a.y - b.y || a.x - b.x),
);
const heroMaxHeight = computed(() =>
  heroLevel.layout.reduce((max, tile) => Math.max(max, tile.height || 0), 0),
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

const heroIsGoal = (x: number, y: number) => heroLevel.goals.some((g) => g.x === x && g.y === y);

const heroIsStart = (x: number, y: number) => heroLevel.start.x === x && heroLevel.start.y === y;

const heroRobotStyle = computed(() => {
  const start = heroLevel.start;
  const tile = heroLevel.layout.find((tl) => tl.x === start.x && tl.y === start.y);
  const height = tile?.height || 0;
  const p = isoPos(start.x, start.y, height);
  return {
    transform: `translate(${p.x + TILE_W / 2}px, ${p.y + TILE_H / 2}px)`,
    zIndex: Math.round((start.x + start.y) * 10 + height + 5),
  };
});

// Center of the actual rendered content (tiles + robot) in scene coordinates,
// so the preview centers the level itself instead of anchoring it top-left.
const heroContentCenter = computed(() => {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const tile of heroLevel.layout) {
    const p = isoPos(tile.x, tile.y);
    const h = tile.height || 0;
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x + TILE_W);
    minY = Math.min(minY, p.y - h * HEIGHT_STEP);
    maxY = Math.max(maxY, p.y + TILE_H + BASE_THICKNESS);
  }
  const start = heroLevel.start;
  const startTile = heroLevel.layout.find((tl) => tl.x === start.x && tl.y === start.y);
  const sp = isoPos(start.x, start.y, startTile?.height || 0);
  const anchorX = sp.x + TILE_W / 2;
  const anchorY = sp.y + TILE_H / 2;
  minX = Math.min(minX, anchorX - 34);
  maxX = Math.max(maxX, anchorX + 34);
  minY = Math.min(minY, anchorY - 36);
  maxY = Math.max(maxY, anchorY + 28);
  return { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
});

const heroSceneStyle = computed(() => {
  const size = Math.max(heroLevel.topology.gridWidth, heroLevel.topology.gridHeight);
  const width = size * TILE_W + 28;
  const height = size * TILE_H + heroMaxHeight.value * HEIGHT_STEP + BASE_THICKNESS + 56;
  const center = heroContentCenter.value;
  return {
    width: `${width}px`,
    height: `${height}px`,
    transform: `translate(${width / 2 - center.x}px, ${height / 2 - center.y}px)`,
    transformOrigin: "center center",
  };
});

/* --- Pointer tilt on the hero double-bezel (fine pointers only) --- */

const heroShell = ref<HTMLElement | null>(null);
const tiltX = ref(0);
const tiltY = ref(0);
let targetTiltX = 0;
let targetTiltY = 0;
let tiltRaf = 0;
let canTilt = false;

function tiltTick() {
  tiltX.value += (targetTiltX - tiltX.value) * 0.08;
  tiltY.value += (targetTiltY - tiltY.value) * 0.08;
  if (Math.abs(targetTiltX - tiltX.value) > 0.01 || Math.abs(targetTiltY - tiltY.value) > 0.01) {
    tiltRaf = requestAnimationFrame(tiltTick);
  } else {
    tiltRaf = 0;
  }
}

function kickTilt() {
  if (!tiltRaf) tiltRaf = requestAnimationFrame(tiltTick);
}

function onHeroPointerMove(event: PointerEvent) {
  if (!canTilt || !heroShell.value) return;
  const rect = heroShell.value.getBoundingClientRect();
  const nx = (event.clientX - rect.left) / rect.width - 0.5;
  const ny = (event.clientY - rect.top) / rect.height - 0.5;
  targetTiltY = nx * 6;
  targetTiltX = -ny * 5;
  kickTilt();
}

function onHeroPointerLeave() {
  if (!canTilt) return;
  targetTiltX = 0;
  targetTiltY = 0;
  kickTilt();
}

onMounted(() => {
  void progressStore.load();
  canTilt =
    window.matchMedia("(pointer: fine)").matches && !usePreferences().prefersReducedMotion();
});

onBeforeUnmount(() => {
  if (tiltRaf) cancelAnimationFrame(tiltRaf);
});

const heroTiltStyle = computed(() => ({
  transform: `rotateX(${tiltX.value.toFixed(3)}deg) rotateY(${tiltY.value.toFixed(3)}deg)`,
}));

/* --- Scroll reveal directive (IntersectionObserver, transform/opacity only) --- */

const revealCleanupMap = new WeakMap<
  HTMLElement,
  { observer: IntersectionObserver; timerId?: number }
>();

const vReveal: Directive<HTMLElement, number | undefined> = {
  mounted(el, binding) {
    if (usePreferences().prefersReducedMotion()) return;
    el.classList.add("reveal-init");
    const delay = binding.value ?? 0;
    if (delay) el.style.transitionDelay = `${delay}ms`;
    const record: { observer: IntersectionObserver; timerId?: number } = {
      observer: new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              el.classList.add("reveal-in");
              record.observer.disconnect();
              record.timerId = window.setTimeout(() => {
                el.style.transitionDelay = "";
                record.timerId = undefined;
              }, delay + 1000);
            }
          }
        },
        { threshold: 0.15 },
      ),
    };
    revealCleanupMap.set(el, record);
    record.observer.observe(el);
  },
  beforeUnmount(el) {
    const record = revealCleanupMap.get(el);
    if (!record) return;
    record.observer.disconnect();
    if (record.timerId !== undefined) {
      window.clearTimeout(record.timerId);
    }
    revealCleanupMap.delete(el);
  },
};

/* --- Content sections --- */

const sealChips = computed(() => [
  { seal: "O(1)" as const, textCls: "text-mint-300", label: isEn.value ? "Direct" : "Direct" },
  { seal: "O(n)" as const, textCls: "text-amber-300", label: isEn.value ? "Loops" : "Boucles" },
  {
    seal: "O(log n)" as const,
    textCls: "text-violet-300",
    label: isEn.value ? "Portals" : "Portails",
  },
]);

const marqueeRunes = computed(() => {
  const names = ["MOVE", "TURN_L", "JUMP", "LIGHT", "LOOP", "IF_RUNE", "PROC_1"] as const;
  const glyphs = ["○", "△", "◇", "⬡"];
  return names.map((name, i) => ({ name: t(`editor.blocks.${name}`), glyph: glyphs[i % 4] }));
});

const sensorGlyphs = computed(() => [
  { glyph: "○", label: t("editor.runes.circle") },
  { glyph: "△", label: t("editor.runes.triangle") },
  { glyph: "◇", label: t("editor.runes.diamond") },
  { glyph: "⬡", label: t("editor.runes.hexagon") },
]);

const stats = computed(() => [
  {
    value: String(WORLD_ORDER.length),
    label: isEn.value ? "Sanctums" : "Sanctuaires",
    cls: "text-mint-300",
  },
  {
    value: String(CAMPAIGN_LEVEL_COUNT),
    label: isEn.value ? "Levels" : "Niveaux",
    cls: "text-amber-300",
  },
  { value: "4", label: isEn.value ? "Rune families" : "Familles de runes", cls: "text-violet-300" },
  { value: "3", label: isEn.value ? "Big-O seals" : "Sceaux Big-O", cls: "text-emerald-300" },
]);

const howSteps = computed(() => [
  {
    icon: "i-ph-magnifying-glass-plus-light",
    box: "bg-mint-300/10 ring-mint-300/30",
    text: "text-mint-300",
    title: isEn.value ? "Read the Ruins" : "Observez le Sanctuaire",
    desc: isEn.value
      ? "Inspect heights, crystal beacons, switches, and carved floor runes across the isometric grid."
      : "Repérez les hauteurs, balises de cristal, interrupteurs et runes gravées sur la grille isométrique.",
  },
  {
    icon: "i-ph-code-block-light",
    box: "bg-violet-400/10 ring-violet-400/30",
    text: "text-violet-300",
    title: isEn.value ? "Inscribe Runes" : "Gravez les Runes",
    desc: isEn.value
      ? "Drag and nest sequence, loop, and conditional blocks within your command budget."
      : "Glissez et imbriquez séquences, boucles et conditions dans la limite d’instructions.",
  },
  {
    icon: "i-ph-sparkle-light",
    box: "bg-amber-400/10 ring-amber-400/30",
    text: "text-amber-300",
    title: isEn.value ? "Awaken & Refine" : "Éveillez & Optimisez",
    desc: isEn.value
      ? "Run the Sprite Bot at your chosen pace and earn Big-O mastery seals."
      : "Lancez le Sprite Bot à votre rythme et décrochez les sceaux de maîtrise Big-O.",
  },
]);

const stepOne = computed(() => {
  const first = howSteps.value[0];
  if (!first) throw new Error("howSteps must define at least one step");
  return first;
});

const runeFamilies = computed(() => [
  {
    family: "sequence" as const,
    name: isEn.value ? "Sequence" : "Séquence",
    tag: "MOVE · TURN · JUMP",
    dot: "bg-mint-300",
    tagCls: "text-mint-300",
    desc: isEn.value
      ? "Move, turn, jump monoliths, and ignite crystal beacons step by step."
      : "Avancer, pivoter, bondir entre les dalles et éveiller les balises de cristal.",
  },
  {
    family: "loop" as const,
    name: isEn.value ? "Repeat Loops" : "Boucles Répéter",
    tag: "REPEAT n",
    dot: "bg-amber-400",
    tagCls: "text-amber-300",
    desc: isEn.value
      ? "Compress long stone paths into clean O(n) rhythmic cycles."
      : "Condensez les longs chemins de pierre en cycles rythmiques O(n).",
  },
  {
    family: "condition" as const,
    name: isEn.value ? "Sensor Runes" : "Runes Capteurs",
    tag: "IF ○ △ ◇ ⬡",
    dot: "bg-violet-400",
    tagCls: "text-violet-300",
    desc: isEn.value
      ? "Branch dynamically on carved ○ △ ◇ ⬡ stone glyphs."
      : "Branchez vos instructions selon les glyphes gravés ○ △ ◇ ⬡.",
  },
  {
    family: "procedure" as const,
    name: isEn.value ? "Procedure P1" : "Procédure P1",
    tag: "DEFINE P1",
    dot: "bg-emerald-400",
    tagCls: "text-emerald-300",
    desc: isEn.value
      ? "Encapsulate reusable rituals and master recursive patterns."
      : "Encapsulez des rituels réutilisables et maîtrisez la récursivité.",
  },
]);

const worldCards = computed(() =>
  WORLD_ENTRY_STUBS.map((stub) => {
    const theme = getWorldTheme(stub.worldId);
    return {
      id: stub.worldId,
      accent: theme.accentColor,
      secondary: theme.secondaryColor,
      subtitle: t(`worlds.${stub.worldId}.subtitle`),
      name: t(`worlds.${stub.worldId}.name`),
      description: t(`worlds.${stub.worldId}.description`),
      levelId: stub.levelId,
      levelTitle: localize(stub.levelTitle),
    };
  }),
);

const pad2 = (n: number | undefined) => String(n ?? 0).padStart(2, "0");
</script>

<template>
  <div class="relative min-h-[100dvh] overflow-x-hidden bg-[#07090F] text-stone-100">
    <!-- Fixed atmosphere: radial bioluminescent orbs + film grain -->
    <div aria-hidden="true" class="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div
        class="absolute -top-48 left-1/2 h-[560px] w-[880px] -translate-x-1/2 rounded-full bg-mint-300/[0.07] blur-[130px]"
      />
      <div
        class="absolute -left-40 top-[38%] h-[480px] w-[480px] rounded-full bg-violet-400/[0.08] blur-[130px]"
      />
      <div
        class="absolute -right-40 top-[68%] h-[520px] w-[520px] rounded-full bg-cyan-400/[0.05] blur-[130px]"
      />
    </div>
    <div
      aria-hidden="true"
      class="landing-grain pointer-events-none fixed inset-0 z-[70] opacity-[0.05]"
    />

    <div class="relative z-10">
      <!-- Hero: editorial split -->
      <section
        class="mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-14 px-4 pb-24 pt-32 sm:px-6 sm:pt-36 lg:grid-cols-2 lg:gap-10 lg:pb-32 lg:pt-44"
      >
        <div>
          <div v-reveal>
            <span class="eyebrow text-mint-300">
              <span class="pulse-dot h-1.5 w-1.5 rounded-full bg-mint-300" />
              {{ isEn ? "Mystic Algorithmic Sanctums" : "Sanctuaires Algorithmiques Mystiques" }}
            </span>
          </div>

          <h1
            v-reveal="80"
            class="mt-7 font-display text-[2.85rem] font-bold leading-[1.02] tracking-tight text-stone-50 sm:text-6xl lg:text-[4.4rem] xl:text-[5.2rem]"
          >
            <span class="block">{{
              isEn ? "Master the logic of code," : "Maîtrisez la logique du code,"
            }}</span>
            <span
              class="block bg-gradient-to-r from-mint-300 via-mint-200 to-violet-400 bg-clip-text text-transparent"
            >
              {{ isEn ? "one rune at a time." : "une rune à la fois." }}
            </span>
          </h1>

          <p
            v-reveal="160"
            class="mt-6 max-w-lg text-base leading-relaxed text-stone-400 sm:text-lg"
          >
            {{
              isEn
                ? "Guide the Sprite Bot across forgotten bioluminescent monolith ruins. You cannot steer directly — inscribe algorithmic runes to awaken every crystal beacon."
                : "Guidez le Sprite Bot à travers d’anciens sanctuaires bioluminescents. Vous ne le pilotez pas directement : gravez vos runes algorithmiques pour éveiller chaque balise de cristal."
            }}
          </p>

          <div v-reveal="240" class="mt-10 flex flex-wrap items-center gap-4">
            <NuxtLink
              :to="continueLevelId > 1 ? `/play?level=${continueLevelId}` : '/play'"
              data-testid="hero-play-cta"
              class="group inline-flex items-center gap-3 rounded-full bg-mint-300 py-2 pl-7 pr-2 font-display text-base font-bold text-[#0B0E17] transition-all duration-500 ease-[var(--ease-spring)] hover:bg-mint-200 active:scale-[0.98]"
            >
              {{
                continueLevelId > 1
                  ? isEn
                    ? `Continue · Level ${continueLevelId}`
                    : `Continuer · Niveau ${continueLevelId}`
                  : isEn
                    ? "Enter the Sanctum"
                    : "Entrer dans le Sanctuaire"
              }}
              <span
                class="flex h-9 w-9 items-center justify-center rounded-full bg-[#0B0E17]/10 transition-transform duration-500 ease-[var(--ease-premium)] group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:scale-110"
              >
                <UIcon name="i-ph-arrow-up-right-light" class="h-4 w-4" />
              </span>
            </NuxtLink>

            <span
              v-if="completedCount > 0"
              data-testid="home-progress-badge"
              class="inline-flex items-center gap-1.5 rounded-full bg-amber-400/10 px-3.5 py-2 font-mono text-xs font-bold text-amber-300 ring-1 ring-amber-400/30"
            >
              ★ {{ totalStars }} · {{ completedCount }}/40
            </span>

            <NuxtLink
              to="/builder"
              class="inline-flex items-center gap-3 rounded-full bg-white/5 py-3.5 pl-6 pr-6 font-display text-base font-semibold text-stone-100 ring-1 ring-white/15 transition-all duration-500 ease-[var(--ease-premium)] hover:bg-white/10 hover:ring-white/30 active:scale-[0.98]"
            >
              <UIcon name="i-ph-cube-transparent-light" class="h-5 w-5 text-violet-300" />
              {{ isEn ? "Level Builder" : "Constructeur" }}
            </NuxtLink>
          </div>
        </div>

        <!-- Live isometric preview of a real campaign level, in a tilting double-bezel shell -->
        <div v-reveal="200" class="relative" style="perspective: 1400px">
          <div
            ref="heroShell"
            class="relative rounded-[2rem] bg-white/5 p-1.5 ring-1 ring-white/10 will-change-transform"
            :style="heroTiltStyle"
            @pointermove="onHeroPointerMove"
            @pointerleave="onHeroPointerLeave"
          >
            <!-- Floating proficiency seal chip overlapping the shell corner -->
            <div class="hero-float absolute -top-7 right-8 z-10 hidden sm:block">
              <div class="rounded-2xl bg-white/5 p-1 ring-1 ring-white/10">
                <div
                  class="flex items-center gap-2.5 rounded-[calc(1rem-0.25rem)] bg-[#0D1120] px-3.5 py-2.5 shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]"
                >
                  <ProficiencySeal seal="O(1)" size="sm" />
                  <div>
                    <div class="font-mono text-[11px] font-bold leading-none text-mint-300">
                      O(1)
                    </div>
                    <div
                      class="mt-1 font-mono text-[9px] uppercase tracking-[0.2em] text-stone-500"
                    >
                      {{ isEn ? "Optimal path" : "Trajet optimal" }}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div
              class="overflow-hidden rounded-[calc(2rem-0.375rem)] bg-[#0C101E] shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]"
            >
              <div class="flex items-center justify-between gap-2 p-5 pb-0">
                <span
                  class="rounded-full bg-white/5 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-stone-400 ring-1 ring-white/10"
                >
                  LVL {{ pad2(heroLevel.id) }} //
                  {{ t(`worlds.${heroWorldId}.name`).toUpperCase() }}
                </span>
                <span class="font-mono text-xs tracking-[0.3em] text-violet-300">○ △ ◇ ⬡</span>
              </div>

              <div
                class="relative m-4 h-64 overflow-hidden rounded-2xl bg-[#07090F] ring-1 ring-white/5 sm:h-80"
              >
                <div
                  class="absolute inset-0"
                  :style="{
                    background: `radial-gradient(ellipse 62% 55% at 50% 42%, ${heroTheme.viewportGlow}, transparent 72%)`,
                  }"
                />
                <div class="hero-grid absolute inset-0" />
                <div class="relative flex h-full items-center justify-center">
                  <div class="origin-center scale-[0.72] sm:scale-100" :style="heroSceneStyle">
                    <div
                      v-for="tile in heroTiles"
                      :key="`${tile.x}-${tile.y}`"
                      class="pointer-events-none absolute"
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
                    <div class="pointer-events-none absolute" :style="heroRobotStyle">
                      <div class="hero-robot">
                        <IsometricRobot
                          :dir="heroLevel.start.dir"
                          :accent-color="heroTheme.accentColor"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div class="grid grid-cols-3 gap-3 p-5 pt-1">
                <div
                  v-for="chip in sealChips"
                  :key="chip.seal"
                  class="flex flex-col items-center gap-1.5 rounded-2xl bg-white/[0.03] py-3 ring-1 ring-white/10"
                >
                  <ProficiencySeal :seal="chip.seal" size="sm" />
                  <span class="font-mono text-[11px] font-bold" :class="chip.textCls">{{
                    chip.seal
                  }}</span>
                  <span class="text-[10px] text-stone-500">{{ chip.label }}</span>
                </div>
              </div>

              <p class="truncate px-5 pb-5 pt-1 font-mono text-[11px] text-stone-500">
                {{ localize(heroLevel.title) }} — {{ localize(heroLevel.description) }}
              </p>
            </div>
          </div>
        </div>
      </section>

      <!-- Rune marquee strip -->
      <div aria-hidden="true" class="relative overflow-hidden border-y border-white/10 py-5">
        <div class="marquee flex w-max items-center">
          <div v-for="copy in 2" :key="copy" class="flex items-center gap-10 pr-10">
            <span
              v-for="item in marqueeRunes"
              :key="`${copy}-${item.name}`"
              class="flex items-center gap-3 font-mono text-xs uppercase tracking-[0.3em] text-stone-500"
            >
              <span class="text-stone-600">{{ item.glyph }}</span>{{ item.name }}
            </span>
          </div>
        </div>
      </div>

      <!-- Stats strip -->
      <section class="mx-auto w-full max-w-7xl px-4 py-24 sm:px-6 lg:py-32">
        <div
          v-reveal
          class="grid grid-cols-2 gap-y-10 lg:grid-cols-4 lg:divide-x lg:divide-white/10"
        >
          <div v-for="s in stats" :key="s.label" class="px-2 text-center lg:px-8 lg:text-left">
            <div class="font-display text-5xl font-bold tracking-tight sm:text-6xl" :class="s.cls">
              {{ s.value }}
            </div>
            <div class="mt-3 font-mono text-[10px] uppercase tracking-[0.25em] text-stone-500">
              {{ s.label }}
            </div>
          </div>
        </div>
      </section>

      <!-- How it works: asymmetrical bento -->
      <section class="mx-auto w-full max-w-7xl px-4 py-24 sm:px-6 lg:py-32">
        <div
          v-reveal
          class="mb-14 flex flex-col gap-6 lg:mb-20 lg:flex-row lg:items-end lg:justify-between"
        >
          <div class="max-w-2xl">
            <span class="eyebrow text-violet-300">{{
              isEn ? "How it works" : "Fonctionnement"
            }}</span>
            <h2
              class="mt-5 font-display text-4xl font-bold tracking-tight text-stone-50 sm:text-5xl lg:text-6xl"
            >
              {{ isEn ? "Three moves to mastery" : "Trois gestes vers la maîtrise" }}
            </h2>
            <p class="mt-4 max-w-xl text-base text-stone-400 sm:text-lg">
              {{
                isEn
                  ? "From reading the ruins to refining your Big-O seals — a ritual in three acts."
                  : "De la lecture des ruines au perfectionnement de vos sceaux Big-O — un rituel en trois actes."
              }}
            </p>
          </div>
          <span class="hidden font-mono text-xs tracking-[0.3em] text-stone-600 lg:block"
            >01 — 03</span
          >
        </div>

        <div class="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div v-reveal class="lg:col-span-5 lg:row-span-2">
            <div
              class="h-full rounded-[2rem] bg-white/5 p-1.5 ring-1 ring-white/10 transition-transform duration-700 ease-[var(--ease-premium)] hover:-translate-y-1.5"
            >
              <div
                class="flex h-full flex-col rounded-[calc(2rem-0.375rem)] bg-[#0C101E] p-8 shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)] lg:p-10"
              >
                <div class="flex items-start justify-between">
                  <div
                    class="flex h-14 w-14 items-center justify-center rounded-2xl ring-1"
                    :class="[stepOne.box, stepOne.text]"
                  >
                    <UIcon :name="stepOne.icon" class="h-7 w-7" />
                  </div>
                  <span class="font-mono text-xs text-stone-600">01</span>
                </div>
                <h3
                  class="mt-8 font-display text-2xl font-bold tracking-tight text-stone-50 lg:text-3xl"
                >
                  {{ stepOne.title }}
                </h3>
                <p class="mt-3 leading-relaxed text-stone-400">{{ stepOne.desc }}</p>
                <div class="mt-auto grid grid-cols-2 gap-3 pt-10">
                  <div
                    v-for="g in sensorGlyphs"
                    :key="g.glyph"
                    class="flex items-center gap-3 rounded-xl bg-white/[0.03] px-4 py-3 ring-1 ring-white/10"
                  >
                    <span class="font-mono text-lg text-mint-300">{{ g.glyph }}</span>
                    <span class="font-mono text-[10px] uppercase tracking-[0.2em] text-stone-400">{{
                      g.label
                    }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div
            v-for="(step, i) in howSteps.slice(1)"
            :key="step.title"
            v-reveal="(i + 1) * 120"
            class="lg:col-span-7"
          >
            <div
              class="h-full rounded-[2rem] bg-white/5 p-1.5 ring-1 ring-white/10 transition-transform duration-700 ease-[var(--ease-premium)] hover:-translate-y-1.5"
            >
              <div
                class="flex h-full items-start gap-6 rounded-[calc(2rem-0.375rem)] bg-[#0C101E] p-8 shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]"
              >
                <div
                  class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ring-1"
                  :class="[step.box, step.text]"
                >
                  <UIcon :name="step.icon" class="h-6 w-6" />
                </div>
                <div class="min-w-0 flex-1">
                  <h3 class="font-display text-xl font-bold tracking-tight text-stone-50">
                    {{ step.title }}
                  </h3>
                  <p class="mt-2 text-sm leading-relaxed text-stone-400">{{ step.desc }}</p>
                </div>
                <span class="font-mono text-xs text-stone-600">0{{ i + 2 }}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Algorithmic rune families: staggered grid -->
      <section class="mx-auto w-full max-w-7xl px-4 py-24 sm:px-6 lg:py-32">
        <div
          v-reveal
          class="mb-14 flex flex-col gap-6 lg:mb-24 lg:flex-row lg:items-end lg:justify-between"
        >
          <div class="max-w-2xl">
            <span class="eyebrow text-amber-300">{{ isEn ? "The Grimoire" : "Le Grimoire" }}</span>
            <h2
              class="mt-5 font-display text-4xl font-bold tracking-tight text-stone-50 sm:text-5xl lg:text-6xl"
            >
              {{ isEn ? "Algorithmic Rune Families" : "Familles de Runes" }}
            </h2>
            <p class="mt-4 max-w-xl text-base text-stone-400 sm:text-lg">
              {{
                isEn
                  ? "Colorblind-safe geometry paired with tactile carved-stone blocks."
                  : "Des formes géométriques accessibles associées à des blocs de pierre gravée."
              }}
            </p>
          </div>
          <span class="hidden font-mono text-xs tracking-[0.3em] text-stone-600 lg:block"
            >○ △ ◇ ⬡</span
          >
        </div>

        <div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div
            v-for="(family, i) in runeFamilies"
            :key="family.name"
            v-reveal="i * 100"
            class="lg:even:mt-10"
          >
            <div
              class="h-full rounded-[2rem] bg-white/5 p-1.5 ring-1 ring-white/10 transition-transform duration-700 ease-[var(--ease-premium)] hover:-translate-y-2"
            >
              <div
                class="flex h-full flex-col rounded-[calc(2rem-0.375rem)] bg-[#0C101E] p-7 shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]"
              >
                <div class="flex items-center justify-between">
                  <RuneMedallion :family="family.family" size="md" />
                  <span class="h-2.5 w-2.5 rounded-full" :class="family.dot" />
                </div>
                <h3 class="mt-6 font-display text-xl font-bold tracking-tight text-stone-50">
                  {{ family.name }}
                </h3>
                <p class="mt-2.5 text-sm leading-relaxed text-stone-400">{{ family.desc }}</p>
                <div
                  class="mt-auto pt-8 font-mono text-[10px] uppercase tracking-[0.25em]"
                  :class="family.tagCls"
                >
                  {{ family.tag }}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Four sanctums: editorial rows -->
      <section
        id="sanctums"
        class="mx-auto w-full max-w-7xl scroll-mt-28 px-4 py-24 sm:px-6 lg:py-32"
      >
        <div
          v-reveal
          class="mb-10 flex flex-col gap-6 lg:mb-14 lg:flex-row lg:items-end lg:justify-between"
        >
          <div class="max-w-2xl">
            <span class="eyebrow text-emerald-300">{{
              isEn ? "The Campaign" : "La Campagne"
            }}</span>
            <h2
              class="mt-5 font-display text-4xl font-bold tracking-tight text-stone-50 sm:text-5xl lg:text-6xl"
            >
              {{ isEn ? "Seven sanctums, one journey" : "Sept sanctuaires, un périple" }}
            </h2>
            <p class="mt-4 max-w-xl text-base text-stone-400 sm:text-lg">
              {{
                isEn
                  ? "Each world hides a level in its own bioluminescent palette — enter directly from its slab."
                  : "Chaque monde cache un niveau dans sa propre palette bioluminescente — entrez directement depuis sa dalle."
              }}
            </p>
          </div>
          <span class="hidden font-mono text-xs tracking-[0.3em] text-stone-600 lg:block"
            >01 → 07</span
          >
        </div>

        <NuxtLink
          v-for="(card, i) in worldCards"
          :key="card.id"
          v-reveal="i * 90"
          :to="`/play?level=${card.levelId}`"
          :aria-label="card.name"
          class="group relative block border-t border-white/10 py-9 last:border-b lg:py-11"
        >
          <div
            class="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-700 ease-[var(--ease-premium)] group-hover:opacity-100"
            :style="{
              background: `radial-gradient(560px 220px at 18% 50%, ${card.accent}17, transparent 70%)`,
            }"
          />
          <div class="relative grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-center lg:gap-6">
            <span
              class="font-mono text-xs text-stone-600 transition-colors duration-500 ease-[var(--ease-premium)] group-hover:text-stone-300 lg:col-span-1"
            >
              0{{ i + 1 }}
            </span>
            <div class="lg:col-span-6">
              <span
                class="font-mono text-[10px] uppercase tracking-[0.25em]"
                :style="{ color: card.accent }"
              >
                {{ card.subtitle }}
              </span>
              <h3
                class="mt-2 font-display text-3xl font-bold tracking-tight text-stone-50 transition-transform duration-700 ease-[var(--ease-premium)] group-hover:translate-x-2 lg:text-4xl"
              >
                {{ card.name }}
              </h3>
              <p class="mt-2 max-w-md text-sm leading-relaxed text-stone-400">
                {{ card.description }}
              </p>
            </div>
            <div class="flex items-center justify-between gap-4 lg:col-span-5 lg:justify-end">
              <span
                class="truncate rounded-full bg-white/5 px-4 py-2 font-mono text-[11px] text-stone-300 ring-1 ring-white/10"
              >
                <span :style="{ color: card.accent }"
                  >{{ isEn ? "LVL" : "NIV" }} {{ pad2(card.levelId) }}</span
                >
                — {{ card.levelTitle }}
              </span>
              <span
                class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-stone-300 ring-1 ring-white/15 transition-all duration-500 ease-[var(--ease-premium)] group-hover:scale-105 group-hover:bg-mint-300 group-hover:text-[#0B0E17] group-hover:ring-mint-300"
              >
                <UIcon
                  name="i-ph-arrow-right-light"
                  class="h-5 w-5 transition-transform duration-500 ease-[var(--ease-premium)] group-hover:translate-x-0.5"
                />
              </span>
            </div>
          </div>
        </NuxtLink>
      </section>

      <!-- Bottom CTA: double-bezel monolith -->
      <section class="mx-auto w-full max-w-7xl px-4 pb-28 pt-4 sm:px-6 lg:pb-40">
        <div v-reveal>
          <div class="rounded-[2.5rem] bg-white/5 p-1.5 ring-1 ring-white/10 sm:p-2">
            <div
              class="relative overflow-hidden rounded-[calc(2.5rem-0.375rem)] bg-[#0C101E] px-6 py-20 text-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)] sm:rounded-[calc(2.5rem-0.5rem)] lg:py-28"
            >
              <div
                class="pointer-events-none absolute inset-0"
                style="
                  background: radial-gradient(
                    ellipse 55% 60% at 50% 45%,
                    rgba(140, 229, 198, 0.1),
                    transparent 70%
                  );
                "
              />
              <SpriteBotFace
                class="pointer-events-none absolute -bottom-8 -right-8 h-48 w-48 rotate-6 opacity-[0.05] sm:h-64 sm:w-64"
                accent-color="#8CE5C6"
              />
              <div class="relative">
                <span class="eyebrow text-mint-300">{{
                  isEn ? "Begin the Ritual" : "Commencez le Rituel"
                }}</span>
                <h2
                  class="mx-auto mt-6 max-w-3xl font-display text-4xl font-bold tracking-tight text-stone-50 sm:text-5xl lg:text-6xl"
                >
                  {{
                    isEn
                      ? "Ready to light the first crystal?"
                      : "Prêt à allumer le premier cristal ?"
                  }}
                </h2>
                <p class="mx-auto mt-5 max-w-xl text-base text-stone-400 sm:text-lg">
                  {{
                    isEn
                      ? "Start in the Abyssal Sanctum and progress through Ember Forge, Astral Observatory, and Sunken Jade."
                      : "Commencez dans le Sanctuaire Abyssal et explorez la Forge de Braise, l’Observatoire Astral et le Jade Englouti."
                  }}
                </p>
                <div class="mt-10 flex flex-wrap items-center justify-center gap-4">
                  <NuxtLink
                    to="/play"
                    class="group inline-flex items-center gap-3 rounded-full bg-mint-300 py-2 pl-7 pr-2 font-display text-base font-bold text-[#0B0E17] transition-all duration-500 ease-[var(--ease-spring)] hover:bg-mint-200 active:scale-[0.98]"
                  >
                    {{ isEn ? "Start Playing" : "Commencer à jouer" }}
                    <span
                      class="flex h-9 w-9 items-center justify-center rounded-full bg-[#0B0E17]/10 transition-transform duration-500 ease-[var(--ease-premium)] group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:scale-110"
                    >
                      <UIcon name="i-ph-arrow-up-right-light" class="h-4 w-4" />
                    </span>
                  </NuxtLink>
                  <NuxtLink
                    to="/builder"
                    class="inline-flex items-center gap-3 rounded-full bg-white/5 py-3.5 pl-6 pr-6 font-display text-base font-semibold text-stone-100 ring-1 ring-white/15 transition-all duration-500 ease-[var(--ease-premium)] hover:bg-white/10 hover:ring-white/30 active:scale-[0.98]"
                  >
                    <UIcon name="i-ph-cube-transparent-light" class="h-5 w-5 text-violet-300" />
                    {{ isEn ? "Build Your Own Level" : "Créez votre niveau" }}
                  </NuxtLink>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
/* Eyebrow pill: hairline ring tinted by currentColor */
.eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 0.625rem;
  border-radius: 9999px;
  padding: 0.375rem 0.875rem;
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.25em;
  border: 1px solid color-mix(in srgb, currentColor 30%, transparent);
  background-color: color-mix(in srgb, currentColor 8%, transparent);
}

/* Fixed film grain overlay */
.landing-grain {
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
  background-size: 180px 180px;
}

/* Isometric viewport grid hairlines, faded at the edges */
.hero-grid {
  background-image:
    linear-gradient(rgb(255 255 255 / 0.04) 1px, transparent 1px),
    linear-gradient(90deg, rgb(255 255 255 / 0.04) 1px, transparent 1px);
  background-size: 32px 32px;
  mask-image: radial-gradient(ellipse 70% 60% at 50% 45%, black, transparent 75%);
  -webkit-mask-image: radial-gradient(ellipse 70% 60% at 50% 45%, black, transparent 75%);
}

/* Scroll reveal: heavy fade-up with blur, custom premium curve */
.reveal-init {
  opacity: 0;
  transform: translateY(48px);
  filter: blur(10px);
  transition:
    opacity 0.9s var(--ease-premium),
    transform 0.9s var(--ease-premium),
    filter 0.9s var(--ease-premium);
}

.reveal-in {
  opacity: 1;
  transform: translateY(0);
  filter: blur(0);
}

/* Infinite loops (marquee + idle floats) */
.marquee {
  animation: marquee 32s linear infinite;
}

@keyframes marquee {
  to {
    transform: translateX(-50%);
  }
}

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
  animation: hero-float 3.4s var(--ease-premium) infinite;
}

.hero-float {
  animation: hero-float 5.5s var(--ease-premium) infinite;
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
  .reveal-init {
    opacity: 1;
    transform: none;
    filter: none;
    transition: none;
  }
  .marquee,
  .hero-robot,
  .hero-float,
  .pulse-dot {
    animation: none;
  }
}
</style>
