import type { ProgressRepository, TelemetryRepository } from "#shared/ports/storage.port";
import { defineNuxtPlugin, useRuntimeConfig } from "#imports";
import {
  LocalProgressRepository,
  LocalTelemetryRepository,
} from "./adapters/local-storage.adapter";
import { ViteHubProgressRepository, ViteHubTelemetryRepository } from "./adapters/vitehub.adapter";

export default defineNuxtPlugin(() => {
  const config = useRuntimeConfig();
  const storageConfig = config.public.logicbotStorage as
    | { driver?: "local" | "vitehub" }
    | undefined;
  const driver = storageConfig?.driver ?? "local";

  const progressRepo: ProgressRepository =
    driver === "vitehub" ? new ViteHubProgressRepository() : new LocalProgressRepository();

  const telemetryRepo: TelemetryRepository =
    driver === "vitehub" ? new ViteHubTelemetryRepository() : new LocalTelemetryRepository();

  return {
    provide: {
      progressRepo,
      telemetryRepo,
    },
  };
});
