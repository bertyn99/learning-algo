import { addComponent, createResolver, defineNuxtModule } from "@nuxt/kit";

export interface StageRendererOptions {
  driver: "svg" | "pixi";
}

export default defineNuxtModule<StageRendererOptions>({
  meta: {
    name: "logicbot-stage-renderer",
    configKey: "logicbotStage",
  },
  defaults: {
    driver: "svg",
  },
  setup(options, nuxt) {
    const resolver = createResolver(import.meta.url);

    nuxt.options.runtimeConfig.public.logicbotStage = {
      driver: options.driver,
    };

    // Pixi adapter is reserved for a later phase; falls back to SvgStage for now.
    const stageComponentPath =
      options.driver === "pixi"
        ? resolver.resolve("./runtime/app/adapters/svg/SvgStage.vue")
        : resolver.resolve("./runtime/app/adapters/svg/SvgStage.vue");

    addComponent({
      name: "LogicBotStage",
      filePath: stageComponentPath,
    });
  },
});
