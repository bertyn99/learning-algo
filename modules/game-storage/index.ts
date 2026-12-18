import { addPlugin, createResolver, defineNuxtModule } from "@nuxt/kit";

export interface GameStorageOptions {
  driver: "local" | "vitehub";
}

export default defineNuxtModule<GameStorageOptions>({
  meta: {
    name: "logicbot-game-storage",
    configKey: "logicbotStorage",
  },
  defaults: {
    driver: "local",
  },
  setup(options, nuxt) {
    const resolver = createResolver(import.meta.url);

    nuxt.options.runtimeConfig.public.logicbotStorage = {
      driver: options.driver,
    };

    addPlugin(resolver.resolve("./runtime/app/plugin"));
  },
});
