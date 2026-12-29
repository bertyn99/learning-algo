import { resolve } from "node:path";
import { defineVitestProject } from "@nuxt/test-utils/config";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vitest/config";

export default defineConfig(async () => ({
  test: {
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      exclude: ["node_modules/", "dist/", ".nuxt/"],
    },
    projects: [
      {
        plugins: [vue()],
        test: {
          name: "unit",
          environment: "happy-dom",
          globals: true,
          setupFiles: ["tests/setup/unit-i18n.ts"],
          include: ["tests/{unit,components,integration}/**/*.{test,spec}.ts"],
        },
        resolve: {
          alias: {
            "~": resolve(import.meta.dirname, "./app"),
            "~~": resolve(import.meta.dirname, "."),
            "#shared": resolve(import.meta.dirname, "./shared"),
          },
        },
      },
      await defineVitestProject({
        test: {
          name: "nuxt",
          include: ["tests/nuxt/**/*.{test,spec}.ts"],
          environment: "nuxt",
          hookTimeout: 120000,
        },
      }),
    ],
  },
}));
