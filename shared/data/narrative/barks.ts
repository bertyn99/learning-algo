import type { BarkRule } from "../../schemas/narrative.zod";

/**
 * Contextual Lumen barks selected by priority, `once` flags, and `cooldownRuns`.
 * All lines stay strictly <= 140 chars in both FR and EN.
 */
export const BARK_RULES: readonly BarkRule[] = [
  // ── Hub (/worlds) barks ──────────────────────────────────────────────
  {
    id: "hub_crown_equipped",
    surface: "hub",
    priority: 100,
    once: true,
    mood: "proud",
    text: {
      fr: "La Couronne Éternelle te va à merveille ! Les sanctuaires s'inclinent.",
      en: "The Eternal Crown suits you! The sanctums bow in recognition.",
    },
    when: { kind: "cosmetic_equipped", slot: "crown" },
  },
  {
    id: "hub_streak_7",
    surface: "hub",
    priority: 85,
    cooldownRuns: 5,
    mood: "excited",
    text: {
      fr: "Sept jours de flamme continue ! Ta rigueur réveille toute la cité.",
      en: "Seven straight days of flame! Your focus wakes the whole city.",
    },
    when: { kind: "streak_at_least", count: 7 },
  },
  {
    id: "hub_streak_3",
    surface: "hub",
    priority: 70,
    once: true,
    mood: "proud",
    text: {
      fr: "Trois jours d'affilée ! Le rythme devient une seconde nature.",
      en: "Three days in a row! The rhythm is becoming second nature.",
    },
    when: { kind: "streak_at_least", count: 3 },
  },
  {
    id: "hub_scarf_equipped",
    surface: "hub",
    priority: 65,
    once: true,
    mood: "playful",
    text: {
      fr: "Chic cette écharpe ! Même le vent des cavernes va l'envier.",
      en: "Sharp scarf! Even the cavern winds will be jealous.",
    },
    when: { kind: "cosmetic_equipped", slot: "scarf" },
  },
  {
    id: "hub_big_o_logn",
    surface: "hub",
    priority: 60,
    once: true,
    mood: "excited",
    text: {
      fr: "Un sceau O(log n) ! Couper le problème en deux, c'est de l'art pur.",
      en: "An O(log n) seal! Halving the search space is pure art.",
    },
    when: { kind: "big_o_earned", seal: "O(log n)" },
  },
  {
    id: "hub_all_worlds_hint",
    surface: "hub",
    priority: 40,
    mood: "curious",
    text: {
      fr: "Chaque sanctuaire restaure un sens d'Algorune. Prêt pour la suite ?",
      en: "Each sanctum restores one of Algorune's senses. Ready for the next?",
    },
    when: { kind: "level_cleared", levelId: 6 },
  },
  {
    id: "hub_default",
    surface: "hub",
    priority: 10,
    mood: "calm",
    text: {
      fr: "Bienvenue au camp, archiviste. Ouvre le Journal quand tu veux !",
      en: "Welcome back to camp, archivist. Open the Field Journal anytime!",
    },
    when: { kind: "always" },
  },

  // ── Play fail barks ──────────────────────────────────────────────────
  {
    id: "fail_infinite_loop",
    surface: "play_fail",
    priority: 90,
    cooldownRuns: 2,
    mood: "worried",
    text: {
      fr: "Ouh, ça tourne en rond ! Vérifie la condition d'arrêt de ta boucle.",
      en: "Whoa, spinning in circles! Check your loop's stop condition.",
    },
    when: { kind: "has_fail_reason", reasons: ["STEP_LIMIT", "RECURSION_LIMIT"] },
  },
  {
    id: "fail_bonk_wall",
    surface: "play_fail",
    priority: 80,
    cooldownRuns: 3,
    mood: "playful",
    text: {
      fr: "Aïe, la pierre était plus dure que prévu ! Un petit pas de côté ?",
      en: "Ouch, that stone was harder than expected! Try turning first?",
    },
    when: { kind: "has_fail_reason", reasons: ["INVALID_MOVE", "INVALID_JUMP"] },
  },
  {
    id: "fail_gentle_comeback",
    surface: "play_fail",
    priority: 75,
    cooldownRuns: 2,
    mood: "curious",
    text: {
      fr: "Pas de panique : le débogueur pas à pas montre exactement où ça dévie.",
      en: "No worries: the step debugger shows the exact frame where it diverged.",
    },
    when: { kind: "consecutive_fails_at_least", count: 3 },
  },

  // ── Play idle barks ──────────────────────────────────────────────────
  {
    id: "idle_w7_friend",
    surface: "play_idle",
    priority: 50,
    once: true,
    mood: "proud",
    text: {
      fr: "Ma mémoire est entière grâce à toi. Faisons briller le Sanctuaire !",
      en: "My memory is whole thanks to you. Let's light up this Sanctum!",
    },
    when: { kind: "choice_equals", key: "w7_stance", value: "friend" },
  },

  // ── Play win barks ───────────────────────────────────────────────────
  {
    id: "win_o1_seal",
    surface: "play_win",
    priority: 85,
    cooldownRuns: 4,
    mood: "excited",
    text: {
      fr: "Temps constant O(1) ! Peu importe la taille de la salle, tu files droit.",
      en: "Constant time O(1)! No matter the room size, you glide right through.",
    },
    when: { kind: "big_o_earned", seal: "O(1)" },
  },
];
