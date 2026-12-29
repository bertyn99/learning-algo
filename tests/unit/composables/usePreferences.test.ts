import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePreferences } from "~/composables/usePreferences";

function mockMatchMedia(matches: boolean): void {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)" ? matches : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe("usePreferences", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute("data-motion");
    document.documentElement.removeAttribute("data-high-contrast");
    document.documentElement.removeAttribute("data-text-scale");
    mockMatchMedia(false);
  });

  afterEach(() => {
    const prefs = usePreferences();
    prefs.setMotion("system");
    prefs.setHighContrast(false);
    prefs.setTextScale("100");
    window.localStorage.clear();
  });

  it("mirrors motion, high-contrast, and text-scale preferences onto <html> data attributes", () => {
    const prefs = usePreferences();
    prefs.init();

    expect(document.documentElement.getAttribute("data-motion")).toBeNull();
    expect(document.documentElement.getAttribute("data-high-contrast")).toBeNull();
    expect(document.documentElement.getAttribute("data-text-scale")).toBeNull();

    prefs.setMotion("reduced");
    prefs.setHighContrast(true);
    prefs.setTextScale("115");

    expect(document.documentElement.getAttribute("data-motion")).toBe("reduced");
    expect(document.documentElement.getAttribute("data-high-contrast")).toBe("true");
    expect(document.documentElement.getAttribute("data-text-scale")).toBe("115");

    const raw = window.localStorage.getItem("algorune_preferences_v1");
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw!)).toEqual({
      motion: "reduced",
      highContrast: true,
      textScale: "115",
    });

    prefs.setMotion("system");
    prefs.setHighContrast(false);
    prefs.setTextScale("100");
    expect(document.documentElement.getAttribute("data-motion")).toBeNull();
    expect(document.documentElement.getAttribute("data-high-contrast")).toBeNull();
    expect(document.documentElement.getAttribute("data-text-scale")).toBeNull();
  });

  it("honors explicit motion overrides over system prefers-reduced-motion", () => {
    const prefs = usePreferences();
    prefs.init();

    mockMatchMedia(false);
    prefs.setMotion("system");
    expect(prefs.prefersReducedMotion()).toBe(false);

    mockMatchMedia(true);
    expect(prefs.prefersReducedMotion()).toBe(true);

    prefs.setMotion("full");
    expect(prefs.prefersReducedMotion()).toBe(false);

    mockMatchMedia(false);
    prefs.setMotion("reduced");
    expect(prefs.prefersReducedMotion()).toBe(true);
  });
});
