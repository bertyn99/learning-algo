import type { Ref } from 'vue'
import type { LocalizedText } from '#shared/schemas/level.zod'
import { getCurrentInstance, ref } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * Resolve a LocalizedText value into a plain string for the target locale.
 */
export function localize(text: LocalizedText | undefined, locale = 'fr'): string {
  if (text === undefined) {
    return ''
  }
  if (typeof text === 'string') {
    return text
  }
  return locale.startsWith('en')
    ? text.en
    : text.fr
}

/**
 * Composable returning reactive `locale` and a bound `localize` helper.
 * Safely falls back to `'fr'` outside Nuxt/Vue-i18n setup contexts.
 */
export function useLocalize() {
  let locale: Ref<string> = ref('fr')

  if (getCurrentInstance()) {
    try {
      const i18n = useI18n()
      locale = i18n.locale
    }
    catch {
      // Fallback to default 'fr' when vue-i18n is not installed (e.g. plain unit tests)
    }
  }

  return {
    locale,
    localize: (t: LocalizedText | undefined): string => localize(t, locale.value),
  }
}

function interpolateFallback(template: string, params?: Record<string, unknown>): string {
  if (!params) {
    return template
  }
  return template.replace(/\{(\w+)\}/g, (match, token: string) => {
    if (Object.hasOwn(params, token) && params[token] !== undefined) {
      return String(params[token])
    }
    return match
  })
}

/**
 * Composable returning reactive `locale` and a safe `t` translator
 * that falls back to `fallbacks` outside Vue/vue-i18n contexts.
 */
export function useSafeI18n(fallbacks: Record<string, string> = {}): {
  locale: Ref<string>
  t: (key: string, params?: Record<string, unknown>) => string
} {
  if (getCurrentInstance()) {
    try {
      const i18n = useI18n()
      return {
        locale: i18n.locale,
        t: (key: string, params?: Record<string, unknown>): string => {
          return params
            ? i18n.t(key, params)
            : i18n.t(key)
        },
      }
    }
    catch {
      // Fallback when vue-i18n is not installed (e.g. plain unit tests)
    }
  }

  const locale = ref('fr')
  return {
    locale,
    t: (key: string, params?: Record<string, unknown>): string => {
      const template = fallbacks[key] ?? key
      return interpolateFallback(template, params)
    },
  }
}
