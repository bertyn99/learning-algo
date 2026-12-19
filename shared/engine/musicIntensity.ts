import type { GameStatus, Level } from "../schemas/level.zod";

export interface MusicIntensityInput {
  level?: Level;
  status: GameStatus;
  consecutiveFails: number;
}

const HAZARD_TILE_TYPES = new Set(["cracked", "whisper_gate", "threshold_gate", "door"]);

/**
 * Computes a deterministic 0..1 adaptive music intensity score from level difficulty,
 * spatial hazards, execution state, and retry tension.
 */
export function computeMusicIntensity(input: MusicIntensityInput): number {
  const { level, status, consecutiveFails } = input;
  if (!level) {
    return 0;
  }

  // Calm relief upon victory
  if (status === "WIN") {
    return 0.1;
  }

  // 1. Campaign & world-relative difficulty baseline (0.05 -> 0.58)
  const campaignId = Math.max(1, Math.min(40, level.id >= 90 ? 20 : level.id));
  const globalRatio = (campaignId - 1) / 39; // 0..1 across all 40 levels
  const withinWorldSlot = ((campaignId - 1) % 6) / 5; // 0..1 boss ramp inside each 6-level act
  const isMastersSanctum = level.worldId === "masters-sanctum";

  let intensity = 0.05 + globalRatio * 0.32 + withinWorldSlot * 0.22;
  if (isMastersSanctum) {
    intensity += 0.15;
  }

  // 2. Structural complexity & hazard tension
  if (level.topology?.floors === 2) {
    intensity += 0.08;
  }
  if (level.goals.length >= 3) {
    intensity += 0.06;
  }
  if (level.layout.some((tile) => HAZARD_TILE_TYPES.has(tile.type))) {
    intensity += 0.07;
  }

  // 3. Live gameplay suspense boosts
  if (status === "RUNNING") {
    intensity += 0.22;
  }
  if (consecutiveFails >= 1) {
    intensity += Math.min(0.14, consecutiveFails * 0.07);
  }

  return Math.max(0, Math.min(1, Math.round(intensity * 100) / 100));
}
