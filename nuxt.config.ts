// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    "@nuxt/eslint",
    "@nuxt/scripts",
    "@nuxt/ui",
    "@pinia/nuxt",
    "@vueuse/nuxt",
    "@nuxtjs/i18n",
    "@nuxtjs/seo",
    "@vite-pwa/nuxt",
    "vite-hub/nuxt",
    "evlog/nuxt",
  ],

  // Self-hosted Umami: set NUXT_PUBLIC_UMAMI_WEBSITE_ID (+ NUXT_PUBLIC_UMAMI_HOST_URL).
  // Leave websiteId empty to disable gameplay analytics entirely.
  runtimeConfig: {
    // Server-only flag: set ADMIN_BUILDER_LEVEL=1 (or true) when launching the server
    // to unlock the campaign level selector & rule validator inside /builder.
    adminBuilderLevel: "",
    public: {
      umami: {
        websiteId: "",
        hostUrl: "",
      },
    },
  },

  // Wide events for the cloud-sync API only (never log PINs or raw bodies)
  evlog: {
    env: { service: "algorune" },
    include: ["/api/**"],
  },

  devtools: {
    enabled: true,
  },

  icon: {
    provider: "none",
    serverBundle: false,
    clientBundle: {
      scan: true,
      // Dynamic icons referenced in shared/ data files (achievements, mastery, worlds)
      icons: [
        "ph:arrows-clockwise-bold",
        "ph:bank-bold",
        "ph:binary-bold",
        "ph:castle-turret-bold",
        "ph:clock-bold",
        "ph:compass-bold",
        "ph:crown-bold",
        "ph:cube-transparent-bold",
        "ph:diamond-bold",
        "ph:fire-bold",
        "ph:flame-bold",
        "ph:footprints-bold",
        "ph:function-bold",
        "ph:git-branch-bold",
        "ph:hourglass-bold",
        "ph:infinity-bold",
        "ph:lightning-bold",
        "ph:magnifying-glass-bold",
        "ph:map-trifold-bold",
        "ph:microphone-stage-bold",
        "ph:planet-bold",
        "ph:rocket-launch-bold",
        "ph:scroll-bold",
        "ph:seal-check-bold",
        "ph:sparkle-bold",
        "ph:star-bold",
        "ph:star-four-bold",
        "ph:toggle-right-bold",
        "ph:waveform-bold",
        "ph:warning-circle",
      ],
    },
  },

  ui: {
    fonts: false,
    theme: {
      colors: ["primary", "secondary", "success", "info", "warning", "error", "neutral"],
    },
  },

  alias: {
    "@game": "./app/composables/game",
  },

  css: ["~/assets/css/main.css"],

  experimental: {
    staticRoutes: true,
    viewTransition: true,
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

  site: {
    url: process.env.NUXT_SITE_URL || "https://algorune.bertynboulikou.com",
    name: "Algorune",
    description:
      "Apprends l'algorithmique par le jeu au cœur de sanctuaires runiques : boucles, conditions, variables et commandes vocales.",
    defaultLocale: "fr",
  },

  robots: {
    groups: [
      {
        userAgent: "*",
        allow: ["/"],
        disallow: [
          "/play",
          "/play/",
          "/worlds",
          "/worlds/",
          "/builder",
          "/builder/",
          "/api",
          "/api/",
        ],
      },
    ],
  },

  sitemap: {
    zeroRuntime: true,
    exclude: ["/play", "/play/**", "/worlds", "/worlds/**", "/builder", "/builder/**", "/api/**"],
  },

  // Disabled for now: nuxt-og-image 7.x has an unmet unstorage v1 peer vs Nitro v3's v2 beta
  // and pulls WASM fonts into the Cloudflare Workers bundle.
  ogImage: {
    enabled: false,
  },

  // Disabled to drop mdream_edge_bg.wasm (~288 KB) + runtime (~316 KB) from the Worker bundle.
  aiReady: {
    enabled: false,
  },

  routeRules: {
    "/play": { ssr: false, robots: "noindex, nofollow", sitemap: false },
    "/play/**": { ssr: false, robots: "noindex, nofollow", sitemap: false },
    "/worlds": { ssr: false, robots: "noindex, nofollow", sitemap: false },
    "/worlds/**": { ssr: false, robots: "noindex, nofollow", sitemap: false },
    "/builder": { ssr: false, robots: "noindex, nofollow", sitemap: false },
    "/builder/**": { ssr: false, robots: "noindex, nofollow", sitemap: false },
    "/api/**": { robots: "noindex, nofollow", sitemap: false },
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
    strategies: "generateSW",
    registerType: "autoUpdate",
    manifest: {
      id: "/",
      lang: "fr",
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
          purpose: "any",
        },
        {
          src: "/icon.svg",
          sizes: "any",
          type: "image/svg+xml",
          purpose: "maskable",
        },
      ],
      shortcuts: [
        {
          name: "Jouer / Play",
          short_name: "Jouer",
          url: "/play",
          icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
        },
        {
          name: "Sanctuaires / Worlds",
          short_name: "Mondes",
          url: "/worlds",
          icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
        },
      ],
    },
    generateSW: {
      cleanupOutdatedCaches: true,
      globPatterns: ["**/*.{js,css,html,svg,png,ico,woff2,json}"],
      navigateFallback: null,
      navigateFallbackDenylist: [/^\/api\//],
      runtimeCaching: [
        {
          urlPattern: ({ url }) => url.pathname.startsWith("/api/"),
          handler: "NetworkOnly",
        },
        {
          urlPattern: ({ request, url }) =>
            request.mode === "navigate" && !url.pathname.startsWith("/api/"),
          handler: "NetworkFirst",
          options: {
            cacheName: "algorune-pages",
            networkTimeoutSeconds: 4,
            expiration: {
              maxEntries: 16,
              maxAgeSeconds: 60 * 60 * 24 * 7,
            },
          },
        },
        {
          urlPattern: ({ url }) => url.pathname.startsWith("/audio/music/"),
          handler: "CacheFirst",
          options: {
            cacheName: "algorune-audio",
            rangeRequests: true,
            expiration: {
              maxEntries: 16,
              maxAgeSeconds: 60 * 60 * 24 * 30,
            },
            cacheableResponse: {
              statuses: [0, 200],
            },
          },
        },
      ],
    },
    client: {
      periodicSyncForUpdates: 3600,
    },
    devOptions: {
      enabled: false,
      type: "module",
    },
  },
});
