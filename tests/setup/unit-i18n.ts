import { config } from "@vue/test-utils";
import { beforeEach } from "vitest";
import { createI18n } from "vue-i18n";
import en from "../../i18n/locales/en.json";
import fr from "../../i18n/locales/fr.json";

const i18n = createI18n({
  legacy: false,
  locale: "fr",
  fallbackLocale: "fr",
  messages: { fr, en },
});

config.global.plugins = [...(config.global.plugins ?? []), i18n];

beforeEach(() => {
  i18n.global.locale.value = "fr";
});
