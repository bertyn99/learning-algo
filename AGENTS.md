# AGENTS.md - Algorune Codebase Guide

This document provides essential context for AI coding agents working in this repository.

## Project Overview

Algorune is an educational visual programming game built with Nuxt 4. Players drag command blocks to control a robot navigating a grid.

**Tech Stack:** Nuxt 4, Vue 3, Nuxt UI v4, Tailwind CSS, Pinia, VueUse, Vitest, pnpm

---

## Build/Lint/Test Commands

```bash
# Development
pnpm dev                 # Start dev server at localhost:3000

# Build
pnpm build               # Production build
pnpm preview             # Preview production build

# Linting, Formatting & Type Checking
pnpm lint                # Run Oxlint (tsrs-lint backend for TS 7.1)
pnpm format              # Format with Oxfmt (reads .editorconfig)
pnpm format:check        # Check formatting with Oxfmt
pnpm typecheck           # Run tsrs (Rust port of TypeScript 7.1) over the Nuxt project references

# Testing
pnpm test                # Run all tests with Vitest
pnpm test:ui             # Open Vitest UI
pnpm test:coverage       # Run tests with coverage

# Run a single test file
pnpm test tests/unit/stores/game.test.ts
pnpm test tests/components/GameEditor.test.ts

# Run tests matching a pattern
pnpm test -t "should add a command"
```

---

## Project Structure

```
app/
├── components/          # Vue components
│   ├── game/           # Game-specific (GameViewport, GameEditor, etc.)
│   └── AppLogo.vue     # Shared components
├── composables/        # Vue composables (useXxx naming)
│   ├── game/           # Game logic composables
│   └── useGameEngine.ts # Main engine facade
├── stores/             # Pinia stores
├── types/              # TypeScript type definitions
├── pages/              # Nuxt file-based routing
├── data/               # JSON data files (levels.json)
└── assets/css/         # Global styles

tests/
├── unit/               # Unit tests (stores, composables)
├── components/         # Component tests
└── integration/        # End-to-end flow tests
```

---

## Code Style Guidelines

### Vue Components

```vue
<script setup lang="ts">
import { computed, ref } from "vue";
import type { PropType } from "~/types/game";
import { useGameStore } from "~/stores/game";

// Props with TypeScript
const props = defineProps<{
  level?: Level;
  robot: Robot;
}>();

// Emits with type signatures
const emit = defineEmits<{
  (e: "remove", id: string): void;
  (e: "update", value: ProgramBlock[]): void;
}>();

// Computed with explicit return type
const displayValue = computed<string>(() => {
  return props.robot.dir;
});
</script>

<template>
  <!-- Tailwind classes, Nuxt UI components -->
  <UButton icon="i-ph-play-fill" color="primary"> Play </UButton>
</template>
```

### TypeScript Conventions

- **Types location:** `app/types/` directory
- **Naming:** No `Type` suffix - use `Robot`, `Level`, `Command`
- **Interface vs Type:** Use `interface` for object shapes, `type` for unions/aliases
- **Exports:** Named exports preferred

```typescript
// Good - interface for objects
export interface Robot {
  x: number;
  y: number;
  dir: Direction;
}

// Good - type for unions
export type Direction = "N" | "E" | "S" | "W";
export type GameStatus = "IDLE" | "RUNNING" | "WIN" | "FAIL";
```

### Imports

- Use explicit imports for clarity (don't rely solely on auto-imports)
- Import types with `import type`
- Use `~/` alias for app directory

```typescript
import { computed, ref } from "vue";
import type { Level, Robot } from "~/types/game";
import { useGameStore } from "~/stores/game";
```

### Composables

- **Naming:** `use` prefix (e.g., `useGameEngine`, `useExecution`)
- **Export:** Named export with `export const`
- **Pattern:** Return object with reactive values and methods

```typescript
export const useExecution = () => {
  const store = useGameStore();
  const isExecuting = ref(false);

  const execute = async () => {
    /* ... */
  };

  return {
    execute,
    isExecuting,
  };
};
```

### Pinia Stores

- **Naming:** `use` prefix for store composable (e.g., `useGameStore`)
- **Structure:** `state`, `getters`, `actions`

```typescript
export const useGameStore = defineStore("game", {
  state: () => ({
    currentLevelId: 1,
    robot: { x: 0, y: 0, dir: "N" as const },
  }),

  getters: {
    currentLevel(state): Level | undefined {
      return state.levels.find((l) => l.id === state.currentLevelId);
    },
  },

  actions: {
    loadLevel(levelId: number) {
      /* ... */
    },
  },
});
```

### Error Handling

- Use `useToast()` for user-facing error messages
- Check for null/undefined before accessing properties
- Provide descriptive French error messages for users

```typescript
const toast = useToast();
toast.add({
  title: "Oups !",
  description: "Le robot ne peut pas aller par là...",
  color: "error",
  icon: "i-ph-warning",
});
```

### Styling

- **Tailwind CSS:** Use utility classes in templates
- **Nuxt UI:** Use U-prefixed components (UButton, UIcon, UCard)
- **Custom CSS:** Scoped styles in `<style scoped>` for complex animations
- **Theme colors:** primary, secondary, cyan, magenta, cyber (custom palette)

---

## Testing Conventions

### File Naming

- Both `.test.ts` and `.spec.ts` are used
- Unit tests: `tests/unit/`
- Component tests: `tests/components/`
- Integration tests: `tests/integration/`

### Test Structure

```typescript
import { describe, it, expect, beforeEach } from "vitest";
import { setActivePinia, createPinia } from "pinia";
import { useGameStore } from "~/stores/game";

describe("Feature Name", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it("should do something", () => {
    const store = useGameStore();
    store.loadLevel(1);
    expect(store.status).toBe("IDLE");
  });
});
```

### Component Testing

```typescript
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";

it("should render correctly", () => {
  setActivePinia(createPinia());
  const wrapper = mount(Component, {
    global: {
      plugins: [createPinia()],
      stubs: { VueDraggable: true },
    },
  });
  expect(wrapper.exists()).toBe(true);
});
```

---

## Nuxt UI Best Practices

- Use MCP tools to query component metadata: `nuxt-ui_get-component`
- Prefer built-in components over custom implementations
- Support accessibility (ARIA attributes, keyboard navigation)
- Keep Tailwind classes in templates, not inline styles

---

## Comments & Documentation

- **User-facing logic:** French comments
- **Technical/API:** English comments
- JSDoc for exported functions and composables

---

## Important Notes

- Package manager: **pnpm only** (version 10.23.0)
- Lint: `oxlint` (typescript-eslint does not support TypeScript 7); types via `tsrs` (`typescript` is aliased to `npm:tsrs`)
- No `@ts-ignore` or `as any` - maintain type safety
- Run `pnpm typecheck` before committing significant changes
