<script setup lang="ts">
withDefaults(
  defineProps<{
    accentColor?: string;
  }>(),
  {
    accentColor: "#8CE5C6",
  },
);
</script>

<template>
  <!-- Sprite Bot front-facing helmet, cropped from IsometricRobot.vue head group -->
  <svg viewBox="21 3 25 30" class="overflow-visible" aria-hidden="true" focusable="false">
    <!-- Back / Left Triangular Ear -->
    <path
      d="M26.5 14.5 L24 5.5 L31.2 12.2 Z"
      fill="#1E2640"
      stroke="#0B0E17"
      stroke-width="1.6"
      stroke-linejoin="round"
    />

    <!-- Main Faceted Helmet Mask -->
    <path
      d="M24.2 14.5 L30.8 11.8 L42.5 13.8 L43.2 21.8 L38.5 27.8 L33.2 30.6 L26.5 27.2 L23.4 20.5 Z"
      fill="#252E4C"
      stroke="#0B0E17"
      stroke-width="1.7"
      stroke-linejoin="round"
    />

    <!-- Front / Right Broad Triangular Ear -->
    <path
      d="M36.5 12.8 L43.8 5.2 L42.8 15.2 Z"
      fill="#252E4C"
      stroke="#0B0E17"
      stroke-width="1.6"
      stroke-linejoin="round"
    />
    <path
      d="M38.2 12.4 L43 6.8"
      fill="none"
      stroke="#3E4C6E"
      stroke-width="1.1"
      stroke-linecap="round"
    />

    <!-- Top Crown & Right Temple Bevel Highlight -->
    <path
      d="M25.5 14.2 L31.2 12.4 L41.5 14.2 L42.2 21"
      fill="none"
      stroke="#3E4C6E"
      stroke-width="1.3"
      stroke-linecap="round"
      stroke-linejoin="round"
    />

    <!-- Darkened Front Face Plane -->
    <path d="M24.5 15.5 L36.8 16.5 L37.8 25.5 L33 29.8 L26.8 26.6 L24 20.5 Z" fill="#141929" />
    <!-- Crisp Cheek Ridge Highlight -->
    <path
      d="M36.8 16.5 L37.8 25.5 L33 29.8"
      fill="none"
      stroke="#3E4C6E"
      stroke-width="1"
      stroke-linecap="round"
      opacity="0.7"
    />

    <!-- Large Expressive Tilted Almond/Leaf Eyes -->
    <path
      d="M26 19.6 C27.8 18.8, 30.2 20.2, 30.8 22.8 C28.6 23.4, 26.4 22, 26 19.6 Z"
      :fill="accentColor"
    />
    <path
      d="M35.8 19.8 C34 19, 31.8 20.4, 31.4 23 C33.6 23.5, 35.6 22.2, 35.8 19.8 Z"
      :fill="accentColor"
    />
    <!-- Bright inner eye glow -->
    <ellipse
      cx="28.4"
      cy="21.2"
      rx="1.2"
      ry="0.8"
      transform="rotate(24 28.4 21.2)"
      fill="#FFFFFF"
      opacity="0.6"
    />
    <ellipse
      cx="33.8"
      cy="21.4"
      rx="1.2"
      ry="0.8"
      transform="rotate(-24 33.8 21.4)"
      fill="#FFFFFF"
      opacity="0.6"
    />
  </svg>
</template>
