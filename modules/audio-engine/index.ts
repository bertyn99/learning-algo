import { addPlugin, createResolver, defineNuxtModule } from "@nuxt/kit";

export interface AudioEngineOptions {
  driver: "webaudio" | "silent";
}

export default defineNuxtModule<AudioEngineOptions>({
  meta: {
    name: "logicbot-audio-engine",
    configKey: "logicbotAudio",
  },
  defaults: {
    driver: "webaudio",
  },
  setup(options, nuxt) {
    const resolver = createResolver(import.meta.url);

    nuxt.options.runtimeConfig.public.logicbotAudio = {
      driver: options.driver,
    };

    addPlugin(resolver.resolve("./runtime/app/plugin"));
  },
});
