<script setup lang="ts">
import AchievementsButton from "~/components/game/AchievementsButton.vue";
import AudioControlButton from "~/components/game/AudioControlButton.vue";
import CloudProfileButton from "~/components/game/CloudProfileButton.vue";
import SettingsModal from "~/components/game/SettingsModal.vue";

withDefaults(
  defineProps<{
    variant?: "glass" | "stone";
    compact?: boolean;
  }>(),
  {
    variant: "stone",
    compact: false,
  },
);
</script>

<template>
  <div
    data-testid="game-utility-strip"
    class="inline-flex items-center"
    :class="compact ? 'gap-1.5 max-sm:gap-3' : 'gap-2 max-sm:gap-2.5'"
  >
    <AudioControlButton :compact="compact" />
    <AchievementsButton :compact="compact" />
    <SettingsModal :compact="compact" :variant="variant" />
    <CloudProfileButton :compact="compact" />
  </div>
</template>
