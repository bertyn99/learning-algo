<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute } from "vue-router";

const route = useRoute();
const { locale, setLocale, t } = useI18n();
const localeHead = useLocaleHead({ dir: true, lang: true, seo: true });

useHead(() => ({
  meta: [
    { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
    ...(localeHead.value.meta ?? []),
  ],
  link: [
    { rel: "icon", type: "image/svg+xml", href: "/icon.svg" },
    { rel: "icon", href: "/favicon.ico" },
    ...(localeHead.value.link ?? []),
  ],
  htmlAttrs: localeHead.value.htmlAttrs,
}));

const seoTitle = computed(() => {
  const brand = t("app.title");
  return locale.value.startsWith("en")
    ? `${brand} - Learn algorithmic thinking through play`
    : `${brand} - Maîtrisez l'algorithmique par le jeu`;
});

const seoDescription = computed(() =>
  locale.value.startsWith("en")
    ? "An educational visual programming game across ancient bioluminescent ruins. Guide the Sprite Bot using algorithmic runes!"
    : "Un jeu éducatif de programmation visuelle au cœur de sanctuaires runiques. Guidez le Sprite Bot grâce aux runes algorithmiques !",
);

useSeoMeta({
  title: seoTitle,
  description: seoDescription,
  ogTitle: seoTitle,
  ogDescription: seoDescription,
  twitterCard: "summary_large_image",
});

// Hide global header/footer on fullscreen workspace pages (/play and /builder)
const isWorkspacePage = computed(() => route.path === "/play" || route.path === "/builder");

function toggleLocale() {
  setLocale(locale.value.startsWith("en") ? "fr" : "en");
}
</script>

<template>
  <UApp>
    <UHeader
      v-if="!isWorkspacePage"
      class="border-b border-[#252E4C] bg-[#0E111B]/95 backdrop-blur-md"
    >
      <template #left>
        <NuxtLink to="/" class="logo-link group">
          <AppLogo class="transition-transform duration-300 group-hover:scale-105" />
        </NuxtLink>
      </template>

      <template #right>
        <div class="flex items-center gap-2">
          <UButton
            icon="i-ph-translate-bold"
            color="neutral"
            variant="outline"
            size="sm"
            class="border-[#252E4C] bg-[#181D2E] text-stone-200 hover:border-mint-300 font-mono font-bold text-xs cursor-pointer"
            @click="toggleLocale"
          >
            {{ t("common.langToggle") }}
          </UButton>

          <UButton
            to="/builder"
            icon="i-ph-cube-transparent-bold"
            color="neutral"
            variant="ghost"
            class="text-stone-200 hover:text-violet-300 font-semibold hidden sm:inline-flex"
          >
            {{ t("nav.builder") }}
          </UButton>

          <UButton
            to="/play"
            icon="i-ph-play-fill"
            color="primary"
            variant="solid"
            class="bg-mint-300 hover:bg-mint-200 text-[#0E111B] font-display font-bold"
          >
            {{ t("common.play") }}
          </UButton>
        </div>
      </template>
    </UHeader>

    <UMain class="bg-transparent">
      <NuxtPage />
    </UMain>

    <USeparator v-if="!isWorkspacePage" icon="i-ph-compass-bold" class="text-[#252E4C]" />

    <UFooter
      v-if="!isWorkspacePage"
      class="border-t border-[#252E4C] bg-[#0E111B]/95 backdrop-blur-md"
    >
      <template #left>
        <p class="text-sm text-stone-400 font-mono">
          {{ t("app.title") }} •
          {{ locale.startsWith("en") ? "Algorithmic Sanctums" : "Sanctuaires Algorithmiques" }} • ©
          {{ new Date().getFullYear() }}
        </p>
      </template>

      <template #right>
        <UButton
          to="/play"
          icon="i-ph-play-bold"
          color="secondary"
          variant="ghost"
          class="text-violet-300 hover:text-mint-300 font-bold transition-colors"
        >
          {{ t("nav.playNow") }}
        </UButton>
      </template>
    </UFooter>
  </UApp>
</template>

<style scoped>
.logo-link {
  text-decoration: none;
  display: inline-flex;
  align-items: center;
}
</style>
