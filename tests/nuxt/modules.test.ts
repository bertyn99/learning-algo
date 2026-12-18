import { mountSuspended } from "@nuxt/test-utils/runtime";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
import { useI18n } from "vue-i18n";
import {
  BACKUP_KEY,
  LocalProgressRepository,
  LocalTelemetryRepository,
  MAX_TELEMETRY_EVENTS,
  PRIMARY_KEY,
} from "~~/modules/game-storage/runtime/app/adapters/local-storage.adapter";
import { useNuxtApp } from "#imports";
import { createDefaultProgressSave } from "#shared/schemas/progress.zod";
import { localize, useLocalize } from "~/composables/useLocalize";

describe("local Nuxt Port Modules & i18n", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it("provides $progressRepo, $telemetryRepo and $gameAudio on useNuxtApp()", () => {
    const nuxtApp = useNuxtApp();

    expect(nuxtApp.$progressRepo).toBeDefined();
    expect(typeof nuxtApp.$progressRepo.load).toBe("function");
    expect(typeof nuxtApp.$progressRepo.save).toBe("function");
    expect(typeof nuxtApp.$progressRepo.clear).toBe("function");

    expect(nuxtApp.$telemetryRepo).toBeDefined();
    expect(typeof nuxtApp.$telemetryRepo.record).toBe("function");
    expect(typeof nuxtApp.$telemetryRepo.list).toBe("function");
    expect(typeof nuxtApp.$telemetryRepo.clear).toBe("function");

    expect(nuxtApp.$gameAudio).toBeDefined();
    expect(typeof nuxtApp.$gameAudio.play).toBe("function");
    expect(typeof nuxtApp.$gameAudio.setMuted).toBe("function");
    expect(typeof nuxtApp.$gameAudio.isMuted).toBe("function");
  });

  it("supports mute toggling and sound playback on $gameAudio without throwing", () => {
    const { $gameAudio } = useNuxtApp();

    expect($gameAudio.isMuted()).toBe(false);
    $gameAudio.setMuted(true);
    expect($gameAudio.isMuted()).toBe(true);
    expect(() => $gameAudio.play("move")).not.toThrow();
    $gameAudio.setMuted(false);
    expect($gameAudio.isMuted()).toBe(false);
    expect(() => $gameAudio.play("win")).not.toThrow();
  });

  it("persists progress, rotates backup, recovers from corrupt primary, and refuses newer_version", async () => {
    const repo = new LocalProgressRepository();

    const initial = await repo.load();
    expect(initial?.version).toBe(2);

    const firstSave = createDefaultProgressSave();
    firstSave.streak.count = 3;
    await repo.save(firstSave);

    const secondSave = createDefaultProgressSave();
    secondSave.streak.count = 7;
    await repo.save(secondSave);

    const loaded = await repo.load();
    expect(loaded?.streak.count).toBe(7);
    expect(window.localStorage.getItem(BACKUP_KEY)).toContain('"count":3');

    // Corrupt primary key should recover from backup
    window.localStorage.setItem(PRIMARY_KEY, "{corrupt-json");
    const recovered = await repo.load();
    expect(recovered?.streak.count).toBe(3);

    // Newer version must refuse cleanly without overwriting storage
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const futurePayload = JSON.stringify({ version: 99, futureField: true });
    window.localStorage.setItem(PRIMARY_KEY, futurePayload);

    const refused = await repo.load();
    expect(refused).toBeNull();
    expect(window.localStorage.getItem(PRIMARY_KEY)).toBe(futurePayload);
    expect(warnSpy).toHaveBeenCalled();

    await repo.save(secondSave);
    expect(window.localStorage.getItem(PRIMARY_KEY)).toBe(futurePayload);

    await repo.clear();
    expect(window.localStorage.getItem(PRIMARY_KEY)).toBeNull();
    expect(window.localStorage.getItem(BACKUP_KEY)).toBeNull();
  });

  it("caps LocalTelemetryRepository at 100 valid events", async () => {
    const telemetry = new LocalTelemetryRepository();

    for (let i = 1; i <= 105; i++) {
      await telemetry.record({
        type: "level_start",
        levelId: i,
        timestamp: "2026-11-26T15:00:00Z",
        attempt: 1,
      });
    }

    const events = await telemetry.list();
    expect(events).toHaveLength(MAX_TELEMETRY_EVENTS);
    expect(events[0]?.levelId).toBe(6);
    expect(events[events.length - 1]?.levelId).toBe(105);

    await telemetry.clear();
    expect(await telemetry.list()).toHaveLength(0);
  });

  it("resolves LocalizedText and switches FR/EN locales cleanly with @nuxtjs/i18n", async () => {
    expect(localize(undefined)).toBe("");
    expect(localize("Brut")).toBe("Brut");
    expect(localize({ fr: "Bonjour", en: "Hello" }, "fr")).toBe("Bonjour");
    expect(localize({ fr: "Bonjour", en: "Hello" }, "en")).toBe("Hello");

    const Probe = defineComponent({
      setup() {
        const { t, locale, setLocale } = useI18n();
        const { localize: loc } = useLocalize();
        return { t, locale, setLocale, loc };
      },
      render() {
        const greeting = this.loc({ fr: "Salut", en: "Hi" });
        return h("div", `${this.locale}|${this.t("common.play")}|${greeting}`);
      },
    });

    const wrapper = await mountSuspended(Probe);

    await wrapper.vm.setLocale("fr");
    await wrapper.vm.$nextTick();
    expect(wrapper.text()).toBe("fr|Jouer|Salut");

    await wrapper.vm.setLocale("en");
    await wrapper.vm.$nextTick();
    expect(wrapper.text()).toBe("en|Play|Hi");
  });
});
