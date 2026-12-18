<script setup lang="ts">
import type { MemoryState } from "~/types/game";

defineProps<{
  vars: MemoryState;
  shardsCollected: number;
  showWord?: boolean;
  showSecondary?: boolean;
}>();
</script>

<template>
  <div
    role="region"
    aria-label="Memory Crystals"
    aria-live="polite"
    class="flex flex-wrap items-center gap-2 font-mono text-xs"
  >
    <div
      class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-950/80 border border-sky-400/50 text-sky-200"
    >
      <span class="font-bold text-sky-300">[A]</span>
      <span>{{ vars.A }}</span>
    </div>

    <div
      v-if="showSecondary || vars.B !== 0"
      class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-950/80 border border-amber-400/50 text-amber-200"
    >
      <span class="font-bold text-amber-300">[B]</span>
      <span>{{ vars.B }}</span>
    </div>

    <div
      v-if="showWord || vars.E.length > 0"
      class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-950/80 border border-rose-400/50 text-rose-200 max-w-[160px]"
    >
      <span class="font-bold text-rose-300 shrink-0">[E]</span>
      <span class="truncate">{{ vars.E || "—" }}</span>
    </div>

    <div
      v-if="shardsCollected > 0"
      class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-950/80 border border-emerald-400/50 text-emerald-200"
    >
      <span aria-hidden="true">◆</span>
      <span>{{ shardsCollected }}</span>
    </div>
  </div>
</template>
