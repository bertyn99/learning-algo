// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    "@nuxt/eslint",
    "@nuxt/ui",
    "@pinia/nuxt",
    "@vueuse/nuxt",
    "@nuxtjs/i18n",
    "@vite-pwa/nuxt",
    "vite-hub/nuxt",
  ],

  devtools: {
    enabled: true,
  },

  icon: {
    serverBundle: "local",
  },

  ui: {
    fonts: false,
    theme: {
      colors: [
        "primary",
        "secondary",
        "success",
        "info",
        "warning",
        "error",
        "neutral",
        "cyan",
        "magenta",
        "cyber",
        "mint",
        "amber",
        "violet",
        "emerald",
        "stone",
      ],
    },
  },

  alias: {
    "@game": "./app/composables/game",
  },

  css: ["~/assets/css/main.css"],

  experimental: {
    staticRoutes: true,
  },

  hooks: {
    // tsrs (aliased as the `typescript` package) checks types via its own CLI;
    // @vue/content-mapper maps .vue SFCs through the TypeScript 7.1 content mapper protocol
    "prepare:types": ({ tsConfig }) => {
      Object.assign(tsConfig, {
        contentMappers: [{ package: "@vue/content-mapper", extensions: [".vue"] }],
      });
    },
  },

  compatibilityDate: "2025-07-17",

  vitehub: {
    host: "cloudflare",
    // `bundle` stays off: since 0.15 it only writes a size report to .vitehub/bundle/
  },

  i18n: {
    locales: [
      { code: "fr", language: "fr-FR", file: "fr.json" },
      { code: "en", language: "en-US", file: "en.json" },
    ],
    defaultLocale: "fr",
    strategy: "no_prefix",
    langDir: "locales",
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: "logicbot_locale",
      redirectOn: "root",
    },
  },

  logicbotStage: {
    driver: "svg",
  },

  logicbotStorage: {
    driver: "local",
  },

  logicbotAudio: {
    driver: "nkzw",
  },

  pwa: {
    registerType: "autoUpdate",
    manifest: {
      name: "Algorune — Sanctuaire Algorithmique",
      short_name: "Algorune",
      description:
        "Apprends l'algorithmique par le jeu au cœur de sanctuaires runiques : boucles, conditions, variables et commandes vocales.",
      start_url: "/",
      scope: "/",
      display: "standalone",
      orientation: "any",
      background_color: "#0B0E17",
      theme_color: "#0B0E17",
      categories: ["education", "games"],
      icons: [
        {
          src: "/icon.svg",
          sizes: "any",
          type: "image/svg+xml",
          purpose: "any maskable",
        },
      ],
      shortcuts: [
        {
          name: "Jouer / Play",
          short_name: "Jouer",
          url: "/play",
          icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
        },
      ],
    },
    workbox: {
      globPatterns: ["**/*.{js,css,html,svg,png,ico,woff2,json}"],
      navigateFallback: null,
      navigateFallbackDenylist: [/^\/api\//],
      runtimeCaching: [
        {
          urlPattern: ({ url }) => url.pathname.startsWith("/api/"),
          handler: "NetworkOnly",
        },
      ],
    },
    client: {
      installPrompt: true,
    },
    devOptions: {
      enabled: false,
      type: "module",
    },
  },
});
