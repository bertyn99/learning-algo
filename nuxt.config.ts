// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@nuxt/ui',
    '@pinia/nuxt',
    '@vueuse/nuxt',
    '@nuxtjs/i18n',
    'vite-hub/nuxt',
  ],

  devtools: {
    enabled: true,
  },

  icon: {
    serverBundle: 'local',
  },

  ui: {
    fonts: false,
    theme: {
      colors: [
        'primary',
        'secondary',
        'success',
        'info',
        'warning',
        'error',
        'neutral',
        'cyan',
        'magenta',
        'cyber',
        'mint',
        'amber',
        'violet',
        'emerald',
        'stone',
      ],
    },
  },

  alias: {
    '@game': './app/composables/game',
  },

  css: ['~/assets/css/main.css'],

  experimental: {
    staticRoutes: true,
  },

  hooks: {
    // tsrs (aliased as the `typescript` package) checks types via its own CLI;
    // @vue/content-mapper maps .vue SFCs through the TypeScript 7.1 content mapper protocol
    'prepare:types': ({ tsConfig }) => {
      Object.assign(tsConfig, {
        contentMappers: [
          { package: '@vue/content-mapper', extensions: ['.vue'] },
        ],
      })
    },
  },

  compatibilityDate: '2025-07-17',

  vitehub: {
    host: 'cloudflare',
    // `bundle` stays off: since 0.15 it only writes a size report to .vitehub/bundle/
  },

  i18n: {
    locales: [
      { code: 'fr', language: 'fr-FR', file: 'fr.json' },
      { code: 'en', language: 'en-US', file: 'en.json' },
    ],
    defaultLocale: 'fr',
    strategy: 'no_prefix',
    langDir: 'locales',
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: 'logicbot_locale',
      redirectOn: 'root',
    },
  },

  logicbotStage: {
    driver: 'svg',
  },

  logicbotStorage: {
    driver: 'local',
  },

  logicbotAudio: {
    driver: 'webaudio',
  },
})
