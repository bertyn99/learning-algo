<script setup lang="ts">
import { computed, shallowRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute } from "vue-router";
import GameUtilityStrip from "~/components/game/GameUtilityStrip.vue";
import { usePwaOffline } from "~/composables/usePwaOffline";

const route = useRoute();
const { locale, setLocale, t } = useI18n();
const { canInstall, promptInstall } = usePwaOffline();

function toggleLocale() {
  setLocale(locale.value.startsWith("en") ? "fr" : "en");
}

const menuOpen = shallowRef(false);

watch(
  () => route.path,
  () => {
    menuOpen.value = false;
  },
);

const menuLinks = computed(() => [
  { to: "/worlds", label: t("nav.worlds") },
  { to: "/builder", label: t("nav.builder") },
  { to: "/play", label: t("common.play") },
]);
</script>

<template>
  <div class="min-h-[100dvh] flex flex-col">
    <!-- Floating glass island nav (landing / default layout) -->
    <header
      class="pointer-events-none fixed inset-x-0 top-[calc(1rem+env(safe-area-inset-top,0px))] z-40 flex justify-center px-[calc(1rem+env(safe-area-inset-left,0px))] pr-[calc(1rem+env(safe-area-inset-right,0px))]"
    >
      <nav
        class="pointer-events-auto flex w-full max-w-4xl items-center justify-between gap-3 rounded-full bg-[#0B0E17]/70 py-2 pl-4 pr-2 shadow-[0_12px_40px_-12px_rgba(0,0,0,0.7)] ring-1 ring-white/10 backdrop-blur-xl"
        aria-label="Primary"
      >
        <NuxtLink
          to="/"
          class="nav-logo shrink-0 max-sm:flex max-sm:min-h-11 max-sm:items-center"
          aria-label="Algorune - home"
        >
          <AppLogo />
        </NuxtLink>

        <div class="hidden items-center gap-1 md:flex">
          <NuxtLink to="/worlds" class="nav-link">{{ t("nav.worlds") }}</NuxtLink>
          <NuxtLink to="/builder" class="nav-link">{{ t("nav.builder") }}</NuxtLink>
        </div>

        <div class="flex items-center gap-2">
          <button
            v-if="canInstall"
            type="button"
            data-testid="pwa-install-btn"
            :title="t('pwa.install')"
            class="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-full px-3 font-mono text-xs font-bold text-mint-200 bg-mint-300/10 ring-1 ring-mint-300/35 transition-colors hover:bg-mint-300/20 cursor-pointer"
            @click="promptInstall"
          >
            <UIcon name="i-ph-download-simple-bold" class="h-3.5 w-3.5" />
            <span>{{ t("pwa.install") }}</span>
          </button>

          <GameUtilityStrip variant="glass" />

          <button
            type="button"
            class="hidden h-9 items-center rounded-full px-3.5 font-mono text-xs font-bold text-stone-300 ring-1 ring-white/15 transition-all duration-500 ease-[var(--ease-premium)] hover:bg-white/5 hover:text-white active:scale-[0.97] sm:inline-flex"
            @click="toggleLocale"
          >
            <UIcon name="i-ph-translate-light" class="mr-1.5 h-4 w-4" />
            {{ t("common.langToggle") }}
          </button>

          <NuxtLink
            to="/play"
            class="group inline-flex items-center gap-2 rounded-full bg-mint-300 py-1.5 pl-4 pr-1.5 font-display text-sm font-bold text-[#0B0E17] transition-all duration-500 ease-[var(--ease-spring)] hover:bg-mint-200 active:scale-[0.97]"
          >
            <span class="hidden min-[420px]:inline">{{ t("common.play") }}</span>
            <span
              class="flex h-7 w-7 max-[420px]:h-9 max-[420px]:w-9 items-center justify-center rounded-full bg-[#0B0E17]/10 transition-transform duration-500 ease-[var(--ease-premium)] group-hover:-rotate-12 group-hover:scale-110"
            >
              <UIcon name="i-ph-play-fill" class="h-3.5 w-3.5" />
            </span>
          </NuxtLink>

          <button
            type="button"
            class="relative flex h-10 w-10 max-sm:h-11 max-sm:w-11 items-center justify-center rounded-full ring-1 ring-white/15 transition-colors duration-500 ease-[var(--ease-premium)] hover:bg-white/5 active:scale-[0.97] md:hidden"
            :aria-expanded="menuOpen"
            aria-label="Toggle menu"
            @click="menuOpen = !menuOpen"
          >
            <span
              class="absolute h-[1.5px] w-4 rounded bg-stone-100 transition-all duration-500 ease-[var(--ease-premium)]"
              :class="menuOpen ? 'rotate-45' : '-translate-y-[3.5px]'"
            />
            <span
              class="absolute h-[1.5px] w-4 rounded bg-stone-100 transition-all duration-500 ease-[var(--ease-premium)]"
              :class="menuOpen ? '-rotate-45' : 'translate-y-[3.5px]'"
            />
          </button>
        </div>
      </nav>
    </header>

    <!-- Mobile menu via Reka-backed USlideover for native focus trap & Escape handling -->
    <USlideover
      v-model:open="menuOpen"
      side="right"
      :title="t('app.title')"
      :ui="{
        content: 'bg-[#07090F]/95 backdrop-blur-3xl border-l border-[#252E4C] md:hidden',
        header: 'border-b border-white/10 safe-area-top',
        body: 'flex flex-col justify-between p-6 safe-area-bottom',
      }"
    >
      <template #header>
        <div class="flex w-full items-center justify-between">
          <AppLogo />
          <UButton
            icon="i-ph-x-bold"
            variant="ghost"
            color="neutral"
            size="sm"
            aria-label="Close menu"
            class="rounded-full"
            @click="menuOpen = false"
          />
        </div>
      </template>

      <template #body>
        <nav class="flex flex-1 flex-col items-start justify-center gap-4" aria-label="Mobile">
          <NuxtLink
            v-for="(link, i) in menuLinks"
            :key="link.to"
            :to="link.to"
            class="menu-link group flex items-center gap-4 font-display text-3xl font-bold tracking-tight text-stone-100"
            :style="{ animationDelay: `${80 + i * 60}ms` }"
            @click="menuOpen = false"
          >
            <span class="font-mono text-xs font-normal text-stone-500">0{{ i + 1 }}</span>
            {{ link.label }}
            <UIcon
              name="i-ph-arrow-up-right-light"
              class="h-6 w-6 text-stone-500 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-mint-300"
            />
          </NuxtLink>
        </nav>

        <div class="flex items-center justify-between pt-6 border-t border-white/10">
          <button
            type="button"
            class="inline-flex h-11 items-center rounded-full px-4 font-mono text-xs font-bold text-stone-300 ring-1 ring-white/15 transition-colors hover:bg-white/5 hover:text-white"
            @click="
              toggleLocale();
              menuOpen = false;
            "
          >
            <UIcon name="i-ph-translate-light" class="mr-2 h-4 w-4" />
            {{ t("common.langToggle") }}
          </button>

          <NuxtLink
            to="/play"
            class="group inline-flex items-center gap-2.5 rounded-full bg-mint-300 py-2 pl-5 pr-2 font-display text-sm font-bold text-[#0B0E17] transition-colors hover:bg-mint-200"
            @click="menuOpen = false"
          >
            {{ t("common.play") }}
            <span class="flex h-8 w-8 items-center justify-center rounded-full bg-[#0B0E17]/10">
              <UIcon name="i-ph-play-fill" class="h-4 w-4" />
            </span>
          </NuxtLink>
        </div>
      </template>
    </USlideover>

    <UMain class="flex-1 bg-transparent">
      <slot />
    </UMain>

    <footer class="border-t border-white/10">
      <div
        class="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-4 px-6 py-10 sm:flex-row"
      >
        <p class="font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
          {{ t("app.title") }} •
          {{ locale.startsWith("en") ? "Algorithmic Sanctums" : "Sanctuaires Algorithmiques" }} • ©
          {{ new Date().getFullYear() }}
        </p>
        <NuxtLink
          to="/worlds"
          class="group inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-mint-300 transition-colors duration-500 ease-[var(--ease-premium)] hover:text-mint-200 max-sm:min-h-11 max-sm:px-2"
        >
          {{ t("nav.worlds") }}
          <UIcon
            name="i-ph-arrow-right-light"
            class="h-4 w-4 transition-transform duration-500 ease-[var(--ease-premium)] group-hover:translate-x-1"
          />
        </NuxtLink>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.nav-link {
  border-radius: 9999px;
  padding: 0.5rem 1rem;
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--color-stone-300);
  transition: all 0.5s var(--ease-premium);
}

.nav-link:hover {
  background-color: rgb(255 255 255 / 0.05);
  color: var(--color-stone-50);
}

.nav-logo :deep(.logo-text) {
  font-size: 1.05rem;
}

.nav-logo :deep(.logo-face) {
  width: 27px;
  height: 27px;
}

.menu-link {
  opacity: 0;
  transform: translateY(20px);
  animation: menu-link-in 0.45s var(--ease-premium) forwards;
}

@keyframes menu-link-in {
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .menu-link {
    animation: none;
    opacity: 1;
    transform: none;
  }
}
</style>
