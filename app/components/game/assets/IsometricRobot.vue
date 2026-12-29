<script setup lang="ts">
import type { RobotMood } from "#shared/ports/stage.port";
import type { Command, Direction } from "#shared/schemas/level.zod";
import { computed } from "vue";

const props = withDefaults(
  defineProps<{
    dir: Direction;
    activeAction?: Command | null;
    robotMood?: RobotMood;
    accentColor?: string;
    scarfColor?: string | null;
    eyeColor?: string | null;
    showCrown?: boolean;
  }>(),
  {
    activeAction: null,
    robotMood: "idle",
    accentColor: "#8CE5C6",
    scarfColor: null,
    eyeColor: null,
    showCrown: false,
  },
);

function parseHexRgb(hex: string): [number, number, number] | null {
  const normalized = hex.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(normalized)) {
    const r = Number.parseInt(normalized[0]! + normalized[0]!, 16);
    const g = Number.parseInt(normalized[1]! + normalized[1]!, 16);
    const b = Number.parseInt(normalized[2]! + normalized[2]!, 16);
    return [r, g, b];
  }
  if (/^[0-9a-fA-F]{6}$/.test(normalized)) {
    const r = Number.parseInt(normalized.slice(0, 2), 16);
    const g = Number.parseInt(normalized.slice(2, 4), 16);
    const b = Number.parseInt(normalized.slice(4, 6), 16);
    return [r, g, b];
  }
  return null;
}

function mixHex(baseHex: string, targetHex: string, weight: number): string {
  const base = parseHexRgb(baseHex);
  const target = parseHexRgb(targetHex);
  if (!base || !target) return baseHex;
  const r = Math.round(base[0] * weight + target[0] * (1 - weight));
  const g = Math.round(base[1] * weight + target[1] * (1 - weight));
  const b = Math.round(base[2] * weight + target[2] * (1 - weight));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

const resolvedEyeColor = computed(() => props.eyeColor || props.accentColor);
const resolvedScarfColor = computed(() => props.scarfColor || "#8CE5C6");
const resolvedScarfShadow = computed(() =>
  props.scarfColor ? mixHex(props.scarfColor, "#0B0E17", 0.76) : "#5FD4AE",
);
const resolvedScarfCrease = computed(() =>
  props.scarfColor ? mixHex(props.scarfColor, "#0B0E17", 0.56) : "#38B891",
);

// Isometric directional angles on the ground ring:
// N (dx:0, dy:-1) -> top-right (-30deg visually)
// E (dx:1, dy:0)  -> bottom-right (+30deg)
// S (dx:0, dy:1)  -> bottom-left (+150deg)
// W (dx:-1, dy:0) -> top-left (-150deg)
const isFacingFront = computed(() => props.dir === "E" || props.dir === "S");
const isMirrored = computed(() => props.dir === "S" || props.dir === "W");

const indicatorRotation = computed(() => {
  switch (props.dir) {
    case "N":
      return -30;
    case "E":
      return 30;
    case "S":
      return 150;
    case "W":
      return -150;
    default:
      return 30;
  }
});

const actionClass = computed(() => {
  if (!props.activeAction) return "";
  return `action-${props.activeAction.toLowerCase()}`;
});

const moodClass = computed(() => {
  if (!props.robotMood || props.robotMood === "idle") return "";
  return `mood-${props.robotMood}`;
});
</script>

<template>
  <div
    class="relative w-16 h-16 -translate-x-1/2 -translate-y-[72%] flex items-center justify-center select-none pointer-events-none"
    :class="[actionClass, moodClass]"
    :style="{
      '--robot-accent': resolvedEyeColor,
      '--robot-scarf': resolvedScarfColor,
    }"
  >
    <!-- Grounded contact shadow & directional ring (always stays planted on the floor) -->
    <div class="robot-ground absolute inset-0 flex items-center justify-center pointer-events-none">
      <div
        class="robot-shadow absolute bottom-2.5 w-8 h-3.5 bg-[#06080F]/80 blur-[2px] rounded-full"
      />

      <svg
        viewBox="0 0 64 32"
        class="absolute bottom-1 w-14 h-7 pointer-events-none overflow-visible"
      >
        <ellipse
          cx="32"
          cy="16"
          rx="18"
          ry="9"
          fill="none"
          :stroke="resolvedEyeColor"
          stroke-width="1.3"
          stroke-opacity="0.55"
          stroke-dasharray="4 3"
        />
        <!-- Direction pointer on the iso plane -->
        <g
          class="direction-pointer"
          :style="{ transform: `translate(32px, 16px) rotate(${indicatorRotation}deg)` }"
        >
          <polygon
            points="22,0 14,-4.2 16.5,0 14,4.2"
            :fill="resolvedEyeColor"
            stroke="#0B0E17"
            stroke-width="0.9"
            stroke-linejoin="round"
          />
        </g>
      </svg>
    </div>

    <!-- Elevated / Animated Sprite Bot container (separate from grounded shadow) -->
    <div class="robot-motion relative w-14 h-16 flex items-center justify-center -translate-y-0.5">
      <!-- Subtle bioluminescent aura -->
      <div
        class="robot-glow-area absolute inset-1.5 rounded-full blur-lg opacity-25 animate-pulse-slow"
        :style="{ backgroundColor: resolvedEyeColor }"
      />

      <!-- Sprite Bot SVG (Faceted jackal-eared sentinel, cel-shaded midnight-cobalt + flowing seafoam-mint scarf) -->
      <div
        class="relative robot-body animate-idle-breathe w-14 h-16 flex items-center justify-center"
        :class="{ '-scale-x-100': isMirrored }"
      >
        <svg viewBox="0 0 64 76" class="w-full h-full overflow-visible">
          <!-- Long Billowing Seafoam-Mint Scarf Tail (behind torso/arm, S-curving down left) -->
          <g class="scarf-tail">
            <!-- Rear / lower scarf ribbon fold -->
            <path
              d="M27 32 C19 31.5, 13.5 36, 11.5 43.5 C9.5 51, 7.5 56.5, 6 60.5 C9.5 60, 12.5 57.5, 14.5 53 C16.5 48.5, 19.5 42, 26 36.5 Z"
              :fill="resolvedScarfShadow"
              stroke="#0B0E17"
              stroke-width="1.4"
              stroke-linejoin="round"
            />
            <!-- Front / upper lit scarf ribbon -->
            <path
              d="M27.5 31 C19.5 30.5, 14 34, 12 40 C10.2 45.5, 11.2 51.5, 13.2 55.5 C16.2 52.5, 18.2 46.5, 20.5 41.5 C22.5 37.5, 25 35.5, 28 34 Z"
              :fill="resolvedScarfColor"
              stroke="#0B0E17"
              stroke-width="1.4"
              stroke-linejoin="round"
            />
            <!-- Scarf fold crease -->
            <path
              d="M15.5 37.5 C13.5 41.5, 13 46.5, 14 51.5"
              fill="none"
              :stroke="resolvedScarfCrease"
              stroke-width="1.1"
              stroke-linecap="round"
            />
          </g>

          <!-- Back / Left Arm (upper arm + dark elbow joint + tapered gauntlet + 3-fingered hand) -->
          <g>
            <!-- Upper arm -->
            <path
              d="M27 34.5 L23.8 40 L25.4 40.8 L28.5 35.5 Z"
              fill="#181D2E"
              stroke="#0B0E17"
              stroke-width="1.3"
              stroke-linejoin="round"
            />
            <!-- Elbow joint -->
            <circle cx="24.2" cy="40.8" r="1.2" fill="#0B0E17" />
            <!-- Forearm gauntlet -->
            <path
              d="M23.2 41.4 L25.4 41.8 L24.4 49.5 L22.8 49.2 Z"
              fill="#181D2E"
              stroke="#0B0E17"
              stroke-width="1.3"
              stroke-linejoin="round"
            />
            <!-- Hand / fingers -->
            <path
              d="M22.8 49.2 L21.6 51.8 M23.6 49.5 L23.4 52.4 M24.4 49.5 L25 51.6"
              fill="none"
              stroke="#0B0E17"
              stroke-width="1.2"
              stroke-linecap="round"
            />
          </g>

          <!-- Back / Left Articulated Leg (armored thigh + knee joint + needle-pointed shin) -->
          <g>
            <!-- Thigh -->
            <path
              d="M28.2 46.2 L31.6 46.6 L30.2 54.5 L28.6 54.2 Z"
              fill="#181D2E"
              stroke="#0B0E17"
              stroke-width="1.4"
              stroke-linejoin="round"
            />
            <!-- Knee joint -->
            <circle cx="29.4" cy="54.6" r="1.1" fill="#0B0E17" />
            <!-- Needle-pointed shin -->
            <path
              d="M28.4 55.2 L30.2 55.4 L28 63.8 L27.4 63.6 Z"
              fill="#181D2E"
              stroke="#0B0E17"
              stroke-width="1.3"
              stroke-linejoin="round"
            />
          </g>

          <!-- Front / Right Articulated Leg (armored thigh + knee joint + needle-pointed shin) -->
          <g>
            <!-- Thigh -->
            <path
              d="M34.2 46.2 L38 46.2 L37.8 54.8 L36 54.8 Z"
              fill="#252E4C"
              stroke="#0B0E17"
              stroke-width="1.4"
              stroke-linejoin="round"
            />
            <path
              d="M36.8 47.4 L37 53.5"
              fill="none"
              stroke="#3E4C6E"
              stroke-width="1"
              stroke-linecap="round"
            />
            <!-- Knee joint -->
            <circle cx="36.9" cy="55" r="1.1" fill="#0B0E17" />
            <!-- Needle-pointed shin -->
            <path
              d="M35.8 55.6 L37.8 55.6 L36.6 66 L36 65.8 Z"
              fill="#252E4C"
              stroke="#0B0E17"
              stroke-width="1.3"
              stroke-linejoin="round"
            />
            <path
              d="M36.9 56.6 L36.5 63.2"
              fill="none"
              stroke="#3E4C6E"
              stroke-width="0.9"
              stroke-linecap="round"
            />
          </g>

          <!-- Ribbed Waist & Sculpted Pelvis -->
          <g>
            <!-- Ribbed waist segments -->
            <rect
              x="29.5"
              y="39.5"
              width="7"
              height="4.2"
              rx="1.2"
              fill="#181D2E"
              stroke="#0B0E17"
              stroke-width="1.3"
            />
            <line x1="30" y1="41" x2="36" y2="41" stroke="#0B0E17" stroke-width="0.9" />
            <line x1="30" y1="42.4" x2="36" y2="42.4" stroke="#0B0E17" stroke-width="0.9" />
            <!-- Pelvis shell -->
            <path
              d="M28.2 43.4 L37.8 43.4 L36.2 47.8 L33 48.6 L29.6 47.8 Z"
              fill="#252E4C"
              stroke="#0B0E17"
              stroke-width="1.4"
              stroke-linejoin="round"
            />
            <path d="M28.4 43.6 L32.2 43.6 L32 48.2 L29.6 47.8 Z" fill="#181D2E" opacity="0.7" />
          </g>

          <!-- Compact Faceted Chestplate -->
          <g>
            <path
              d="M26.5 32.5 L39.5 32.5 L37.5 39.8 L28.5 39.8 Z"
              fill="#252E4C"
              stroke="#0B0E17"
              stroke-width="1.5"
              stroke-linejoin="round"
            />
            <!-- Left cel-shadow on torso -->
            <path d="M26.5 32.5 L31.8 32.5 L31.5 39.8 L28.5 39.8 Z" fill="#181D2E" opacity="0.65" />
            <!-- Right chest bevel highlight -->
            <path
              d="M36.5 33.8 L38.4 33.8 L36.8 38.8"
              fill="none"
              stroke="#3E4C6E"
              stroke-width="1.1"
              stroke-linecap="round"
            />
            <template v-if="!isFacingFront">
              <!-- Back Rune Spine Conduit -->
              <rect
                x="31.2"
                y="34"
                width="3.6"
                height="5.2"
                rx="1"
                fill="#181D2E"
                stroke="#0B0E17"
                stroke-width="1"
              />
              <line
                x1="33"
                y1="35.2"
                x2="33"
                y2="37.8"
                :stroke="resolvedEyeColor"
                stroke-width="1.4"
                stroke-linecap="round"
              />
            </template>
          </g>

          <!-- Front / Right Arm (upper arm + dark elbow joint + tapered gauntlet + 3-fingered hand) -->
          <g>
            <!-- Upper arm -->
            <path
              d="M38.2 33.8 L41.8 39.6 L40 40.6 L36.8 35.2 Z"
              fill="#252E4C"
              stroke="#0B0E17"
              stroke-width="1.3"
              stroke-linejoin="round"
            />
            <!-- Elbow joint -->
            <circle cx="41" cy="40.5" r="1.2" fill="#0B0E17" />
            <!-- Forearm gauntlet -->
            <path
              d="M40.2 41.2 L42.4 41.2 L42.2 49.4 L40.6 49.2 Z"
              fill="#252E4C"
              stroke="#0B0E17"
              stroke-width="1.3"
              stroke-linejoin="round"
            />
            <path
              d="M41.6 42.2 L41.6 47.8"
              fill="none"
              stroke="#3E4C6E"
              stroke-width="0.9"
              stroke-linecap="round"
            />
            <!-- Hand / fingers -->
            <path
              d="M40.6 49.2 L39.8 51.6 M41.4 49.4 L41.5 52.3 M42.2 49.2 L43 51.5"
              fill="none"
              stroke="#0B0E17"
              stroke-width="1.2"
              stroke-linecap="round"
            />
          </g>

          <!-- Plush Layered Seafoam-Mint Scarf Cowl Around Neck -->
          <g>
            <!-- Lower collar fold -->
            <path
              d="M25.5 29.2 C29 31.8, 36.5 32.2, 41 29.2 L40.8 33.8 C36 36.4, 29 36.2, 25.2 33.2 Z"
              :fill="resolvedScarfShadow"
              stroke="#0B0E17"
              stroke-width="1.5"
              stroke-linejoin="round"
            />
            <!-- Upper lit collar fold -->
            <path
              d="M25.8 27.6 C29.5 30.8, 36.8 31, 40.6 27.8 L41 31.4 C36.5 34.2, 29.5 34, 25.5 31 Z"
              :fill="resolvedScarfColor"
              stroke="#0B0E17"
              stroke-width="1.4"
              stroke-linejoin="round"
            />
            <!-- Soft inner fold shadow -->
            <path
              d="M27.5 32.2 C31 33.8, 35.5 33.8, 38.8 32"
              fill="none"
              :stroke="resolvedScarfCrease"
              stroke-width="1"
              stroke-linecap="round"
            />
          </g>

          <!-- Faceted Jackal-Eared Helmet Head -->
          <g>
            <!-- Back / Left Triangular Ear (partially behind crown) -->
            <path
              d="M26.5 14.5 L24 5.5 L31.2 12.2 Z"
              fill="#1E2640"
              stroke="#0B0E17"
              stroke-width="1.6"
              stroke-linejoin="round"
            />

            <!-- Main Faceted Helmet Mask (sleek 3/4 isometric prism tapering to chin) -->
            <path
              d="M24.2 14.5 L30.8 11.8 L42.5 13.8 L43.2 21.8 L38.5 27.8 L33.2 30.6 L26.5 27.2 L23.4 20.5 Z"
              fill="#252E4C"
              stroke="#0B0E17"
              stroke-width="1.7"
              stroke-linejoin="round"
            />

            <!-- Front / Right Broad Triangular Ear (growing cleanly from helmet corner) -->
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

            <!-- Optional Eternal Rune Crown (Master's Sanctum M4 Relic) -->
            <g v-if="props.showCrown" data-testid="robot-crown">
              <path
                d="M26.5 12.2 L28.2 7 L31.8 10.6 L35.2 5.4 L37.8 11 L40.5 8 L40.2 13.4 Z"
                fill="#FDE047"
                stroke="#B45309"
                stroke-width="1.1"
                stroke-linejoin="round"
              />
              <circle cx="35.2" cy="5.4" r="1.2" fill="#FEF9C3" />
            </g>

            <template v-if="isFacingFront">
              <!-- Darkened Front Face Plane (chamfered cheek boundary) -->
              <path
                d="M24.5 15.5 L36.8 16.5 L37.8 25.5 L33 29.8 L26.8 26.6 L24 20.5 Z"
                fill="#141929"
              />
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
              <g class="robot-eyes">
                <path
                  d="M26 19.6 C27.8 18.8, 30.2 20.2, 30.8 22.8 C28.6 23.4, 26.4 22, 26 19.6 Z"
                  :fill="resolvedEyeColor"
                />
                <path
                  d="M35.8 19.8 C34 19, 31.8 20.4, 31.4 23 C33.6 23.5, 35.6 22.2, 35.8 19.8 Z"
                  :fill="resolvedEyeColor"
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
              </g>
            </template>

            <template v-else>
              <!-- Back of Helmet Facet & Rune Node -->
              <path
                d="M24.5 15.5 L32 13.5 L39.5 15.5 L38 26.5 L32 29.5 L26 26.5 Z"
                fill="#1C233B"
              />
              <line x1="32" y1="13.5" x2="32" y2="29" stroke="#0B0E17" stroke-width="1.2" />
              <polygon
                points="32,18 34.8,21 32,24 29.2,21"
                fill="#0E111B"
                stroke="#0B0E17"
                stroke-width="1.1"
              />
              <circle cx="32" cy="21" r="1.4" :fill="resolvedEyeColor" opacity="0.9" />
            </template>
          </g>
        </svg>
      </div>

      <!-- Non-mirrored Mood Indicator Badge / Spark -->
      <svg
        v-if="robotMood !== 'idle'"
        viewBox="0 0 64 76"
        class="mood-badge absolute inset-0 w-full h-full overflow-visible pointer-events-none"
      >
        <g v-if="robotMood === 'win'">
          <path
            d="M32 -3 L34.2 2 L39.5 2.5 L35.5 6 L36.8 11.2 L32 8.3 L27.2 11.2 L28.5 6 L24.5 2.5 L29.8 2 Z"
            fill="#FBBF24"
            stroke="#0B0E17"
            stroke-width="1.2"
            stroke-linejoin="round"
          />
        </g>
        <g v-else-if="robotMood === 'bonk'">
          <path
            d="M44 3 L49 0 L47 6 L52 8 L46 10 L47 15 L43 11 L39 13 L41 8 L37 5 L42 5 Z"
            fill="#F87171"
            stroke="#0B0E17"
            stroke-width="1.2"
            stroke-linejoin="round"
          />
        </g>
        <g v-else-if="robotMood === 'dizzy'">
          <ellipse
            cx="32"
            cy="2"
            rx="11"
            ry="3.5"
            fill="none"
            stroke="#A78BFA"
            stroke-width="1.6"
            stroke-dasharray="4 3"
          />
          <circle cx="22" cy="2" r="1.8" fill="#C4B5FD" />
          <circle cx="42" cy="2" r="1.8" fill="#C4B5FD" />
        </g>
        <g v-else-if="robotMood === 'confused'">
          <circle cx="32" cy="2" r="6" fill="#181D2E" stroke="#FBBF24" stroke-width="1.3" />
          <text
            x="32"
            y="4.8"
            text-anchor="middle"
            font-size="8.5"
            font-weight="700"
            fill="#FBBF24"
          >
            ?
          </text>
        </g>
      </svg>
    </div>
  </div>
</template>

<style scoped>
.robot-body {
  transform-origin: 50% 85%;
}

.direction-pointer {
  transition: transform 150ms var(--ease-out);
}

@keyframes idle-breathe {
  0%,
  100% {
    transform: translateY(0) scaleY(1);
  }
  50% {
    transform: translateY(-1px) scaleY(1.015);
  }
}

.animate-idle-breathe {
  animation: idle-breathe 2.6s ease-in-out infinite;
}

@keyframes scarf-flutter {
  0%,
  100% {
    transform: rotate(0deg) skewY(0deg);
  }
  50% {
    transform: rotate(-2.5deg) skewY(1.5deg);
  }
}

.scarf-tail {
  transform-origin: 27px 32px;
  animation: scarf-flutter 2.6s ease-in-out infinite;
}

@keyframes pulse-slow {
  0%,
  100% {
    opacity: 0.2;
    transform: scale(0.95);
  }
  50% {
    opacity: 0.38;
    transform: scale(1.1);
  }
}

.animate-pulse-slow {
  animation: pulse-slow 3.5s ease-in-out infinite;
}

.action-move .robot-motion {
  animation: robot-move-stride var(--step-duration, 240ms) var(--ease-out);
}

.action-move .scarf-tail {
  animation: scarf-move-trail var(--step-duration, 240ms) var(--ease-out);
}

.action-jump .robot-motion {
  animation: robot-jump var(--step-duration, 240ms) var(--ease-out);
}

.action-jump .robot-shadow {
  animation: robot-shadow-jump var(--step-duration, 240ms) var(--ease-out);
}

.action-jump .scarf-tail {
  animation: scarf-jump-trail var(--step-duration, 240ms) var(--ease-out);
}

.action-light .robot-glow-area {
  animation: robot-light-flash var(--step-duration, 240ms) ease-out;
}

.action-light .robot-eyes,
.action-jump .robot-eyes {
  filter: drop-shadow(0 0 3px var(--robot-accent, #8ce5c6)) brightness(1.35);
}

.action-light .scarf-tail {
  animation: scarf-light-flare var(--step-duration, 240ms) var(--ease-out);
}

@keyframes scarf-light-flare {
  0%,
  100% {
    transform: rotate(0deg) scale(1);
  }
  45% {
    transform: rotate(-8deg) scale(1.08);
  }
}

.action-turn_l .robot-motion,
.action-turn_r .robot-motion {
  animation: robot-turn-bounce var(--step-duration, 240ms) var(--ease-out);
}

@keyframes robot-move-stride {
  0%,
  100% {
    transform: translateY(0) scale(1);
  }
  40% {
    transform: translateY(-3.5px) scale(0.98, 1.03);
  }
  80% {
    transform: translateY(0.5px) scale(1.03, 0.97);
  }
}

@keyframes scarf-move-trail {
  0%,
  100% {
    transform: rotate(0deg) skewY(0deg);
  }
  45% {
    transform: rotate(6deg) skewY(-3deg);
  }
}

@keyframes robot-jump {
  0% {
    transform: translateY(0) scale(1);
  }
  14% {
    transform: translateY(2px) scale(1.1, 0.88);
  }
  48% {
    transform: translateY(-26px) scale(0.92, 1.1);
  }
  84% {
    transform: translateY(2px) scale(1.08, 0.92);
  }
  100% {
    transform: translateY(0) scale(1);
  }
}

@keyframes scarf-jump-trail {
  0%,
  100% {
    transform: rotate(0deg) skewY(0deg);
  }
  45% {
    transform: rotate(-10deg) skewY(5deg);
  }
  82% {
    transform: rotate(7deg) skewY(-3deg);
  }
}

@keyframes robot-shadow-jump {
  0%,
  100% {
    transform: scale(1);
    opacity: 0.8;
  }
  50% {
    transform: scale(0.62);
    opacity: 0.4;
  }
}

@keyframes robot-light-flash {
  0% {
    transform: scale(1);
    opacity: 0.25;
  }
  50% {
    transform: scale(2.2);
    opacity: 0.85;
  }
  100% {
    transform: scale(1);
    opacity: 0.25;
  }
}

@keyframes robot-turn-bounce {
  0% {
    transform: translateY(0) scale(1);
  }
  30% {
    transform: translateY(2px) scale(1.08, 0.92);
  }
  68% {
    transform: translateY(-1.5px) scale(0.97, 1.03);
  }
  100% {
    transform: translateY(0) scale(1);
  }
}

.mood-win .robot-motion {
  animation: mood-win-bounce 0.75s cubic-bezier(0.34, 1.56, 0.64, 1) infinite;
}

.mood-bonk .robot-motion {
  animation: mood-bonk-shake 0.48s ease-out;
}

.mood-bonk .robot-eyes,
.mood-dizzy .robot-eyes {
  opacity: 0.72;
  filter: saturate(0.7);
}

.mood-dizzy .robot-motion {
  animation: mood-dizzy-wobble 1.2s ease-in-out infinite;
}

.mood-confused .robot-motion {
  animation: mood-confused-tilt 1.4s ease-in-out infinite;
}

@keyframes mood-win-bounce {
  0%,
  100% {
    transform: translateY(0) scale(1);
  }
  45% {
    transform: translateY(-9px) scale(1.06);
  }
}

@keyframes mood-bonk-shake {
  0%,
  100% {
    transform: translateX(0) rotate(0deg);
  }
  20% {
    transform: translateX(-5px) rotate(-6deg);
  }
  45% {
    transform: translateX(5px) rotate(5deg);
  }
  70% {
    transform: translateX(-3px) rotate(-3deg);
  }
}

@keyframes mood-dizzy-wobble {
  0%,
  100% {
    transform: rotate(-4deg) translateX(-1.5px);
  }
  50% {
    transform: rotate(4deg) translateX(1.5px);
  }
}

@keyframes mood-confused-tilt {
  0%,
  100% {
    transform: rotate(0deg);
  }
  35%,
  65% {
    transform: rotate(-8deg) translateY(-1px);
  }
}

.mood-badge {
  transform-origin: 50% 10%;
  animation: mood-badge-pop 160ms var(--ease-out) both;
}

@keyframes mood-badge-pop {
  from {
    opacity: 0;
    transform: translateY(3px) scale(0.92);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes mood-badge-fade {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes robot-light-fade {
  0%,
  100% {
    opacity: 0.25;
  }
  50% {
    opacity: 0.85;
  }
}

@media (prefers-reduced-motion: reduce) {
  .animate-idle-breathe,
  .scarf-tail,
  .animate-pulse-slow,
  .action-move .robot-motion,
  .action-move .scarf-tail,
  .action-jump .robot-motion,
  .action-jump .robot-shadow,
  .action-jump .scarf-tail,
  .action-light .scarf-tail,
  .action-turn_l .robot-motion,
  .action-turn_r .robot-motion,
  .mood-win .robot-motion,
  .mood-bonk .robot-motion,
  .mood-dizzy .robot-motion,
  .mood-confused .robot-motion {
    animation: none !important;
  }

  .direction-pointer {
    transition: none !important;
  }

  .action-light .robot-glow-area {
    animation: robot-light-fade var(--step-duration, 240ms) ease !important;
  }

  .mood-badge {
    animation: mood-badge-fade 160ms ease both !important;
  }
}
</style>
