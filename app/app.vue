<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { useOverlayStack } from "~/composables/useOverlayStack";
import { usePwaOffline } from "~/composables/usePwaOffline";

const router = useRouter();
const overlayStack = useOverlayStack();
const { locale, t } = useI18n();
const localeHead = useLocaleHead({ dir: true, lang: true, seo: true });
const { isOnline } = usePwaOffline();

// Automatically clear any stale overlay stack entries on route changes
router.afterEach(() => {
  overlayStack.closeAll({ restoreFocus: false });
});

useHead(() => ({
  meta: [
    { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
    { name: "apple-mobile-web-app-capable", content: "yes" },
    { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
    { name: "apple-mobile-web-app-title", content: "Algorune" },
    ...(localeHead.value.meta ?? []),
  ],
  link: [
    { rel: "icon", type: "image/svg+xml", href: "/icon.svg" },
    { rel: "apple-touch-icon", href: "/icon.svg" },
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
</script>

<template>
  <UApp>
    <NuxtPwaManifest />
    <!-- Subtle Offline Indicator Pill -->
    <ClientOnly>
      <div
        v-if="!isOnline"
        data-testid="offline-banner"
        role="status"
        class="fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] right-[calc(0.75rem+env(safe-area-inset-right,0px))] z-50 inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-[#141928]/95 px-3 py-1 font-mono text-[11px] font-bold text-amber-200 shadow-lg backdrop-blur-md"
      >
        <UIcon name="i-ph-wifi-slash-bold" class="w-3.5 h-3.5 text-amber-300" />
        <span>{{ t("pwa.offline") }}</span>
      </div>
    </ClientOnly>

    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>
