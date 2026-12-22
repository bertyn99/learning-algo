import type { ProgressRepository, TelemetryRepository } from "#shared/ports/storage.port";
import { defineNuxtPlugin, useRuntimeConfig, useScriptUmamiAnalytics } from "#imports";
import {
  LocalProgressRepository,
  LocalTelemetryRepository,
} from "./adapters/local-storage.adapter";
import { UmamiTelemetryRepository } from "./adapters/umami.adapter";
import { ViteHubProgressRepository, ViteHubTelemetryRepository } from "./adapters/vitehub.adapter";

export default defineNuxtPlugin(() => {
  const config = useRuntimeConfig();
  const storageConfig = config.public.logicbotStorage as
    | { driver?: "local" | "vitehub" }
    | undefined;
  const driver = storageConfig?.driver ?? "local";

  const progressRepo: ProgressRepository =
    driver === "vitehub" ? new ViteHubProgressRepository() : new LocalProgressRepository();

  const baseTelemetryRepo: TelemetryRepository =
    driver === "vitehub" ? new ViteHubTelemetryRepository() : new LocalTelemetryRepository();

  // Mirror gameplay events to a self-hosted Umami instance when configured (client only)
  let telemetryRepo: TelemetryRepository = baseTelemetryRepo;
  const umamiConfig = config.public.umami as { websiteId?: string; hostUrl?: string } | undefined;
  if (import.meta.client && umamiConfig?.websiteId) {
    // Load the tracker from the self-hosted instance (the registry default points at
    // cloud.umami.is) and never bundle it at build time.
    const hostUrl = umamiConfig.hostUrl?.replace(/\/+$/, "");
    const { proxy } = useScriptUmamiAnalytics({
      websiteId: umamiConfig.websiteId,
      ...(hostUrl ? { hostUrl, scriptInput: { src: `${hostUrl}/script.js` } } : {}),
      scriptOptions: { bundle: false },
    });
    telemetryRepo = new UmamiTelemetryRepository(baseTelemetryRepo, (name, data) => {
      proxy.track(name, data);
    });
  }

  return {
    provide: {
      progressRepo,
      telemetryRepo,
    },
  };
});
