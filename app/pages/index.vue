<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import IsometricRobot from '~/components/game/assets/IsometricRobot.vue'

const { locale } = useI18n()
const isEn = computed(() => locale.value.startsWith('en'))

const pageTitle = computed(() =>
  isEn.value
    ? 'LogicBot - Awaken the Ancient Algorithmic Sanctums'
    : 'LogicBot - Éveillez les Sanctuaires Algorithmiques',
)

const pageDescription = computed(() =>
  isEn.value
    ? 'Guide the Sprite Bot across isometric monolith ruins by inscribing sequences, loops, and conditional runes.'
    : 'Guidez le Sprite Bot à travers des ruines monolithiques isométriques en inscrivant séquences, boucles et runes conditionnelles.',
)

useHead({
  title: pageTitle,
})

useSeoMeta({
  title: pageTitle,
  description: pageDescription,
  ogTitle: pageTitle,
  ogDescription: pageDescription,
})

const runeFamilies = computed(() => [
  {
    name: isEn.value ? 'Sequence' : 'Séquence',
    glyph: '>',
    color: 'border-rune-mint text-mint-300',
    dot: 'bg-mint-300',
    desc: isEn.value
      ? 'Move, turn, jump monoliths, and ignite crystal beacons step by step.'
      : 'Avancer, pivoter, bondir entre les dalles et éveiller les balises de cristal.',
  },
  {
    name: isEn.value ? 'Repeat Loops' : 'Boucles Répéter',
    glyph: '⟳',
    color: 'border-rune-amber text-amber-300',
    dot: 'bg-amber-400',
    desc: isEn.value
      ? 'Compress long stone paths into clean O(n) rhythmic cycles.'
      : 'Condensez les longs chemins de pierre en cycles rythmiques O(n).',
  },
  {
    name: isEn.value ? 'Sensor Runes' : 'Runes Capteurs',
    glyph: '◇',
    color: 'border-rune-violet text-violet-300',
    dot: 'bg-violet-400',
    desc: isEn.value
      ? 'Branch dynamically on carved ○ △ ◇ ⬡ stone glyphs.'
      : 'Branchez vos instructions selon les glyphes gravés ○ △ ◇ ⬡.',
  },
  {
    name: isEn.value ? 'Procedure P1' : 'Procédure P1',
    glyph: 'ƒ',
    color: 'border-rune-emerald text-emerald-300',
    dot: 'bg-emerald-400',
    desc: isEn.value
      ? 'Encapsulate reusable rituals and master recursive patterns.'
      : 'Encapsulez des rituels réutilisables et maîtrisez la récursivité.',
  },
])
</script>

<template>
  <div class="landing-page min-h-screen bg-[#0E111B] text-stone-100 overflow-x-hidden relative">
    <!-- Subtle Monolith Stone Atmosphere -->
    <div
      class="fixed inset-0 pointer-events-none z-0"
      style="background: radial-gradient(ellipse 80% 50% at 50% 0%, rgba(37, 46, 76, 0.4), rgba(14, 17, 27, 0.98) 70%)"
    />

    <div class="relative z-10 max-w-6xl mx-auto px-4 sm:px-6">
      <!-- Hero Section -->
      <section class="pt-16 pb-20 lg:pt-24 lg:pb-24 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        <div class="space-y-6">
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#181D2E] border border-[#252E4C] text-xs font-mono text-mint-300">
            <span class="w-2 h-2 rounded-full bg-mint-300" />
            <span>{{ isEn ? 'MYSTIC ALGORITHMIC SANCTUMS' : 'SANCTUAIRES ALGORITHMIQUES' }}</span>
          </div>

          <h1 class="text-4xl sm:text-5xl lg:text-6xl font-display font-bold tracking-tight leading-[1.08] text-stone-50">
            <span class="block">
              {{ isEn ? 'Master the logic of code,' : 'Maîtrisez la logique du code,' }}
            </span>
            <span class="text-mint-300 block">
              {{ isEn ? 'one carved stone at a time.' : 'une dalle runique à la fois.' }}
            </span>
          </h1>

          <p class="text-lg text-stone-300 leading-relaxed max-w-xl">
            {{
              isEn
                ? 'Guide the Sprite Bot across forgotten bioluminescent monolith ruins. You cannot steer directly — inscribe algorithmic runes to awaken every crystal beacon.'
                : 'Guidez le Sprite Bot à travers d’anciens sanctuaires bioluminescents. Vous ne le pilotez pas directement : gravez vos runes algorithmiques pour éveiller chaque balise de cristal.'
            }}
          </p>

          <div class="flex flex-wrap items-center gap-3 pt-2">
            <UButton
              to="/play"
              size="xl"
              icon="i-ph-play-fill"
              class="bg-mint-300 hover:bg-mint-200 text-[#0E111B] font-display font-bold px-7 py-3.5 border-b-[3px] border-mint-500"
            >
              {{ isEn ? 'Enter the Sanctum' : 'Entrer dans le Sanctuaire' }}
            </UButton>
            <UButton
              to="/builder"
              size="xl"
              variant="outline"
              color="neutral"
              icon="i-ph-cube-transparent-bold"
              class="border-[#3E4C6E] bg-[#181D2E] hover:border-violet-400 text-stone-100 font-display font-semibold px-6 py-3.5"
            >
              {{ isEn ? 'Level Builder' : 'Constructeur' }}
            </UButton>
          </div>
        </div>

        <!-- Carved Monolith & Sprite Bot Showcase -->
        <div class="flex justify-center">
          <div class="stone-card rounded-3xl p-8 w-full max-w-md relative overflow-hidden">
            <div class="flex items-center justify-between mb-6 text-xs font-mono text-stone-400">
              <span>SPRITE BOT // UNIT-01</span>
              <span class="text-mint-300">○ △ ◇ ⬡</span>
            </div>

            <div class="relative h-56 flex items-center justify-center rounded-2xl bg-[#0E111B] border border-[#252E4C]">
              <!-- Decorative isometric stone dais -->
              <svg viewBox="0 0 220 120" class="w-56 h-32 opacity-90">
                <polygon points="110,22 184,59 110,96 36,59" fill="#252E4C" stroke="#0B0E17" stroke-width="2" />
                <polygon points="36,59 110,96 110,112 36,75" fill="#181D2E" stroke="#0B0E17" stroke-width="2" />
                <polygon points="184,59 110,96 110,112 184,75" fill="#0E111B" stroke="#0B0E17" stroke-width="2" />
                <polygon points="110,33 162,59 110,85 58,59" fill="none" stroke="#8CE5C6" stroke-opacity="0.35" stroke-width="1.2" />
              </svg>
              <div class="absolute top-1/2 left-1/2 translate-y-2">
                <IsometricRobot dir="E" accent-color="#8CE5C6" />
              </div>
            </div>

            <div class="grid grid-cols-3 gap-2 mt-5">
              <div class="p-2.5 rounded-xl bg-[#0E111B] border border-[#252E4C] text-center">
                <div class="text-xs font-mono font-bold text-mint-300">
                  O(1)
                </div>
                <div class="text-[10px] text-stone-400">
                  {{ isEn ? 'Direct' : 'Direct' }}
                </div>
              </div>
              <div class="p-2.5 rounded-xl bg-[#0E111B] border border-[#252E4C] text-center">
                <div class="text-xs font-mono font-bold text-amber-300">
                  O(n)
                </div>
                <div class="text-[10px] text-stone-400">
                  {{ isEn ? 'Loops' : 'Boucles' }}
                </div>
              </div>
              <div class="p-2.5 rounded-xl bg-[#0E111B] border border-[#252E4C] text-center">
                <div class="text-xs font-mono font-bold text-violet-300">
                  O(log n)
                </div>
                <div class="text-[10px] text-stone-400">
                  {{ isEn ? 'Portals' : 'Portails' }}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- How It Works Section -->
      <section class="py-16 border-t border-[#252E4C]/70">
        <div class="text-center max-w-2xl mx-auto mb-12">
          <h2 class="text-2xl sm:text-3xl font-display font-bold text-stone-50 tracking-tight mb-3">
            {{ isEn ? 'How the Sanctums Work' : 'Comment fonctionnent les Sanctuaires' }}
          </h2>
          <p class="text-stone-400 text-sm sm:text-base">
            {{
              isEn
                ? 'Three clear steps from observation to algorithmic mastery.'
                : 'Trois étapes claires, de l’observation à la maîtrise algorithmique.'
            }}
          </p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div class="stone-card rounded-2xl p-6 space-y-3">
            <div class="w-11 h-11 rounded-xl bg-mint-300/15 border border-mint-300/40 flex items-center justify-center">
              <UIcon name="i-ph-magnifying-glass-plus-duotone" class="w-6 h-6 text-mint-300" />
            </div>
            <h3 class="text-lg font-display font-bold text-stone-100">
              {{ isEn ? '1. Read the Ruins' : '1. Observez le Sanctuaire' }}
            </h3>
            <p class="text-sm text-stone-300 leading-relaxed">
              {{
                isEn
                  ? 'Inspect heights, crystal beacons, switches, and carved floor runes across the isometric grid.'
                  : 'Repérez les hauteurs, balises de cristal, interrupteurs et runes gravées sur la grille isométrique.'
              }}
            </p>
          </div>

          <div class="stone-card rounded-2xl p-6 space-y-3">
            <div class="w-11 h-11 rounded-xl bg-violet-400/15 border border-violet-400/40 flex items-center justify-center">
              <UIcon name="i-ph-code-block-duotone" class="w-6 h-6 text-violet-300" />
            </div>
            <h3 class="text-lg font-display font-bold text-stone-100">
              {{ isEn ? '2. Inscribe Runes' : '2. Gravez les Runes' }}
            </h3>
            <p class="text-sm text-stone-300 leading-relaxed">
              {{
                isEn
                  ? 'Drag and nest sequence, loop, and conditional blocks within your command budget.'
                  : 'Glissez et imbriquez séquences, boucles et conditions dans la limite d’instructions.'
              }}
            </p>
          </div>

          <div class="stone-card rounded-2xl p-6 space-y-3">
            <div class="w-11 h-11 rounded-xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center">
              <UIcon name="i-ph-sparkle-duotone" class="w-6 h-6 text-amber-300" />
            </div>
            <h3 class="text-lg font-display font-bold text-stone-100">
              {{ isEn ? '3. Awaken & Refine' : '3. Éveillez & Optimisez' }}
            </h3>
            <p class="text-sm text-stone-300 leading-relaxed">
              {{
                isEn
                  ? 'Run the Sprite Bot at your chosen pace and earn Big-O mastery seals.'
                  : 'Lancez le Sprite Bot à votre rythme et décrochez les sceaux de maîtrise Big-O.'
              }}
            </p>
          </div>
        </div>
      </section>

      <!-- Algorithmic Rune Families -->
      <section class="py-16 border-t border-[#252E4C]/70">
        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <h2 class="text-2xl sm:text-3xl font-display font-bold text-stone-50 tracking-tight">
              {{ isEn ? 'Algorithmic Rune Families' : 'Familles de Runes Algorithmiques' }}
            </h2>
            <p class="text-stone-400 text-sm mt-1">
              {{
                isEn
                  ? 'Colorblind-safe geometry paired with tactile carved-stone blocks.'
                  : 'Des formes géométriques accessibles associées à des blocs de pierre gravée.'
              }}
            </p>
          </div>
          <span class="text-xs font-mono text-stone-400">○ △ ◇ ⬡</span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div
            v-for="family in runeFamilies"
            :key="family.name"
            class="p-5 rounded-2xl bg-[#181D2E] border transition-colors"
            :class="family.color"
          >
            <div class="flex items-center justify-between mb-3">
              <span class="font-mono text-xl font-bold">{{ family.glyph }}</span>
              <span class="w-2.5 h-2.5 rounded-full" :class="family.dot" />
            </div>
            <h3 class="font-display font-bold text-base text-stone-100 mb-1.5">
              {{ family.name }}
            </h3>
            <p class="text-xs text-stone-300 leading-relaxed">
              {{ family.desc }}
            </p>
          </div>
        </div>
      </section>

      <!-- Bottom CTA -->
      <section class="py-16 mb-8">
        <div class="stone-card rounded-3xl p-8 sm:p-12 text-center space-y-6">
          <h2 class="text-2xl sm:text-4xl font-display font-bold text-stone-50">
            {{ isEn ? 'Ready to light the first crystal?' : 'Prêt à allumer le premier cristal ?' }}
          </h2>
          <p class="text-stone-300 max-w-xl mx-auto text-sm sm:text-base">
            {{
              isEn
                ? 'Start in the Abyssal Sanctum and progress through Ember Forge, Astral Observatory, and Sunken Jade.'
                : 'Commencez dans le Sanctuaire Abyssal et explorez la Forge de Braise, l’Observatoire Astral et le Jade Englouti.'
            }}
          </p>
          <div>
            <UButton
              to="/play"
              size="xl"
              icon="i-ph-play-fill"
              class="bg-mint-300 hover:bg-mint-200 text-[#0E111B] font-display font-bold px-8 py-3.5 border-b-[3px] border-mint-500"
            >
              {{ isEn ? 'Start Playing' : 'Commencer à jouer' }}
            </UButton>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>
