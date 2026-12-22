<script setup lang="ts">
import type { WorldId } from "#shared/schemas/world.zod";
import type { WorldTileVisuals } from "./tileVisuals";
import { computed } from "vue";

const { worldId, visuals, tileHeight, totalDepth, isLightTile, topColor, leftColor, rightColor } =
  defineProps<{
    worldId: WorldId;
    visuals: WorldTileVisuals;
    tileHeight: number;
    totalDepth: number;
    isLightTile: boolean;
    topColor: string;
    leftColor: string;
    rightColor: string;
  }>();

interface TierPolygon {
  id: string;
  topPoints: string;
  leftPoints: string;
  rightPoints: string;
  bevelPoints: string;
  joints: string[];
  topColor: string;
  leftColor: string;
  rightColor: string;
}

const palette = computed(() => {
  if (worldId === "ember-forge") {
    return {
      top: isLightTile ? "#8A5D46" : "#6E4B3A",
      left: isLightTile ? "#644030" : "#523528",
      right: isLightTile ? "#4A2E22" : "#3B241B",
      highlight: "#D97706",
    };
  }
  return {
    top: topColor,
    left: leftColor,
    right: rightColor,
    highlight: visuals.stoneTopHighlight,
  };
});

const tiers = computed<TierPolygon[]>(() => {
  const stepH = tileHeight >= 3 ? 18 : 13;
  const baseDepth = totalDepth - stepH * 2;

  // World-specific stepped silhouettes
  const specs =
    worldId === "masters-sanctum"
      ? [
          {
            id: "base",
            cx: 32,
            rx: 25,
            ry: 12.4,
            cy: 16 + stepH,
            depth: Math.max(18, totalDepth - stepH),
          },
          {
            id: "cap",
            cx: 32,
            rx: 31,
            ry: 15.2,
            cy: 16,
            depth: stepH,
          },
        ]
      : worldId === "astral-observatory"
        ? [
            {
              id: "base",
              cx: 32,
              rx: 31,
              ry: 15.2,
              cy: 16 + stepH * 2,
              depth: baseDepth,
            },
            {
              id: "mid",
              cx: 35.5,
              rx: 24.5,
              ry: 12.2,
              cy: 16 + stepH - 1.5,
              depth: stepH,
            },
            {
              id: "cap",
              cx: 38.5,
              rx: 18,
              ry: 9,
              cy: 16 - 2.5,
              depth: stepH,
            },
          ]
        : worldId === "ember-forge"
          ? [
              {
                id: "base",
                cx: 32,
                rx: 31,
                ry: 15.2,
                cy: 16 + stepH * 2,
                depth: baseDepth,
              },
              {
                id: "mid",
                cx: 29.5,
                rx: 24,
                ry: 12,
                cy: 16 + stepH - 1,
                depth: stepH,
              },
              {
                id: "cap",
                cx: 27.5,
                rx: 17,
                ry: 8.5,
                cy: 16 - 1.5,
                depth: stepH,
              },
            ]
          : [
              {
                id: "base",
                cx: 32,
                rx: 31,
                ry: 15.2,
                cy: 16 + stepH * 2,
                depth: baseDepth,
              },
              {
                id: "mid",
                cx: 32,
                rx: 24,
                ry: 12,
                cy: 16 + stepH,
                depth: stepH,
              },
              {
                id: "cap",
                cx: 32,
                rx: 16.5,
                ry: 8.25,
                cy: 16,
                depth: stepH,
              },
            ];

  return specs.map((spec, idx) => {
    const { cx, rx, ry, cy, depth } = spec;
    const top = `${cx},${cy - ry} ${cx + rx},${cy} ${cx},${cy + ry} ${cx - rx},${cy}`;
    const left = `${cx - rx},${cy} ${cx},${cy + ry} ${cx},${cy + ry + depth} ${cx - rx},${cy + depth}`;
    const right = `${cx},${cy + ry} ${cx + rx},${cy} ${cx + rx},${cy + depth} ${cx},${cy + ry + depth}`;
    const bevel = `${cx},${cy - ry + 1.4} ${cx + rx - 2.8},${cy} ${cx},${cy + ry - 1.4} ${cx - rx + 2.8},${cy}`;

    // Staggered ashlar masonry vertical joints (2 joints on wider base/mid tiers)
    const joints: string[] = [];
    const leftFracs = idx === 0 ? [0.34, 0.68] : idx === 1 ? [0.46] : [0.55];
    const rightFracs = idx === 0 ? [0.32, 0.66] : idx === 1 ? [0.52] : [0.42];

    for (const f of leftFracs) {
      const jx = cx - rx * f;
      const jy = cy + ry * (1 - f);
      joints.push(`M ${jx} ${jy} L ${jx} ${jy + depth}`);
    }
    for (const f of rightFracs) {
      const jx = cx + rx * f;
      const jy = cy + ry * (1 - f);
      joints.push(`M ${jx} ${jy} L ${jx} ${jy + depth}`);
    }

    // Horizontal masonry course on tall base tier
    if (idx === 0 && depth >= 22) {
      const midY = depth * 0.52;
      joints.push(
        `M ${cx - rx} ${cy + midY} L ${cx} ${cy + ry + midY}`,
        `M ${cx} ${cy + ry + midY} L ${cx + rx} ${cy + midY}`,
      );
    }

    return {
      id: spec.id,
      topPoints: top,
      leftPoints: left,
      rightPoints: right,
      bevelPoints: bevel,
      joints,
      topColor: palette.value.top,
      leftColor: palette.value.left,
      rightColor: palette.value.right,
    };
  });
});
</script>

<template>
  <g>
    <g v-for="tier in tiers" :key="tier.id">
      <polygon
        :points="tier.leftPoints"
        :fill="tier.leftColor"
        stroke="#0B0E17"
        stroke-width="1.55"
        stroke-linejoin="round"
      />
      <polygon
        :points="tier.rightPoints"
        :fill="tier.rightColor"
        stroke="#0B0E17"
        stroke-width="1.55"
        stroke-linejoin="round"
      />
      <path
        v-for="(joint, jIdx) in tier.joints"
        :key="jIdx"
        :d="joint"
        fill="none"
        stroke="#0B0E17"
        stroke-width="1.05"
        stroke-opacity="0.76"
        stroke-linecap="round"
      />
      <polygon
        :points="tier.topPoints"
        :fill="tier.topColor"
        stroke="#0B0E17"
        stroke-width="1.55"
        stroke-linejoin="round"
      />
      <polygon
        :points="tier.bevelPoints"
        fill="none"
        :stroke="
          worldId === 'runestone-citadel'
            ? '#FBBF24'
            : worldId === 'masters-sanctum'
              ? '#E0F2FE'
              : palette.highlight
        "
        :stroke-opacity="
          worldId === 'runestone-citadel' || worldId === 'masters-sanctum' ? 0.55 : 0.24
        "
        stroke-width="0.95"
        stroke-linejoin="round"
      />
    </g>

    <!-- World 7 Floating Void Motes Beneath Base -->
    <g v-if="worldId === 'masters-sanctum'" opacity="0.8">
      <polygon points="10,48 12,49 10,50 8,49" fill="#A78BFA" stroke="#0B0E17" stroke-width="0.5" />
      <polygon
        points="54,47 56,48 54,49 52,48"
        fill="#E0F2FE"
        stroke="#0B0E17"
        stroke-width="0.5"
      />
      <circle cx="32" cy="57" r="1.1" fill="#E0F2FE" />
    </g>

    <!-- Weathered Surface Hairline Cracks Across Tiers -->
    <path
      d="M25 13.5 L29.5 15.5 L31.5 18.5 M38 14 L35.5 16.5 M14 30 L17.5 32 M47 29 L43.5 31"
      fill="none"
      stroke="#0B0E17"
      stroke-width="0.85"
      stroke-opacity="0.6"
      stroke-linecap="round"
    />

    <!-- World 4 Generous Overgrown Moss Patches & Draping Vines -->
    <g v-if="worldId === 'sunken-jade'">
      <!-- Upper cap corner moss -->
      <path
        d="M17 16 L21 15 L23 19.5 L21 22 L19 19 L17 21 Z"
        fill="#4D7C4F"
        stroke="#0B0E17"
        stroke-width="0.85"
        stroke-linejoin="round"
      />
      <!-- Middle tier draping moss & vine -->
      <path
        d="M42 26 Q47 28 52 25 L54 31 L50.5 30 L49 36 L46.5 31 L43 33 Z"
        fill="#4D7C4F"
        stroke="#0B0E17"
        stroke-width="0.85"
        stroke-linejoin="round"
      />
      <path
        d="M44 27 Q48 28.5 51 27"
        fill="none"
        stroke="#69A35B"
        stroke-width="1"
        stroke-linecap="round"
      />
      <!-- Base tier left corner & front ledge moss -->
      <path
        d="M6 38 L12 37 L14 42 L11 45 L8.5 42 L6 44 Z"
        fill="#3E6B40"
        stroke="#0B0E17"
        stroke-width="0.85"
        stroke-linejoin="round"
      />
      <path
        d="M27 49 L32 47.5 L36.5 49.5 L34 55 L32 52.5 L29.5 54.5 Z"
        fill="#4D7C4F"
        stroke="#0B0E17"
        stroke-width="0.85"
        stroke-linejoin="round"
      />
    </g>
  </g>
</template>
