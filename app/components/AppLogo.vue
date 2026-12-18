<script setup lang="ts">
import { useI18n } from "vue-i18n";

const { t } = useI18n();
</script>

<template>
  <div class="logo-container group">
    <SpriteBotFace class="logo-face" />
    <span class="logo-text">{{ t("app.title") }}</span>
  </div>
</template>

<style scoped>
.logo-container {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-weight: 800;
  font-size: 1.25rem;
}

.logo-face {
  width: 32px;
  height: 32px;
  filter: drop-shadow(0 0 5px var(--color-mint-300));
}

.logo-text {
  background: linear-gradient(135deg, var(--color-mint-300), var(--color-violet-400));
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  font-weight: 900;
  letter-spacing: -1px;
  text-transform: uppercase;
  font-family: var(--font-display);
}
</style>
