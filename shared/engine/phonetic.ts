import type { InputSpec } from "../schemas/level.zod";

const FR_EN_WORD_TO_INT: Record<string, number> = {
  // French 0..20 + common homophones
  zero: 0,
  zéro: 0,
  un: 1,
  une: 1,
  deux: 2,
  de: 2,
  "d'eux": 2,
  trois: 3,
  toi: 3,
  troie: 3,
  quatre: 4,
  cat: 4,
  cinq: 5,
  sain: 5,
  saint: 5,
  six: 6,
  sis: 6,
  sept: 7,
  cet: 7,
  cette: 7,
  huit: 8,
  neuf: 9,
  dix: 10,
  dis: 10,
  onze: 11,
  douze: 12,
  treize: 13,
  quatorze: 14,
  quinze: 15,
  seize: 16,
  "dix-sept": 17,
  "dix sept": 17,
  "dix-huit": 18,
  "dix huit": 18,
  "dix-neuf": 19,
  "dix neuf": 19,
  vingt: 20,
  vin: 20,
  // English 0..20 + common homophones
  one: 1,
  won: 1,
  two: 2,
  to: 2,
  too: 2,
  three: 3,
  tree: 3,
  four: 4,
  for: 4,
  fore: 4,
  five: 5,
  seven: 7,
  eight: 8,
  ate: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
};

const COMMAND_ALIASES: Record<string, string> = {
  avance: "avance",
  avancer: "avance",
  avant: "avance",
  marche: "avance",
  forward: "avance",
  move: "avance",
  go: "avance",
  droite: "droite",
  right: "droite",
  gauche: "gauche",
  left: "gauche",
  sauter: "saute",
  saute: "saute",
  jump: "saute",
  hop: "saute",
  allumer: "allume",
  allume: "allume",
  light: "allume",
  ouvrir: "open",
  ouvre: "open",
  open: "open",
  lumiere: "lumiere",
  lumière: "lumiere",
  plus: "plus",
  higher: "plus",
  more: "plus",
  moins: "moins",
  lower: "moins",
  less: "moins",
};

/**
 * Strips accents/diacritics for deterministic fuzzy & phonetic comparison.
 */
function foldAccents(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/**
 * Strips diacritics, trims surrounding punctuation, and normalizes whitespace/case
 * for deterministic word comparison.
 */
export function normalizeSpokenWord(raw: string | number): string {
  return foldAccents(String(raw))
    .trim()
    .toLowerCase()
    .replace(/^[.,!?;:¡¿"'«»]+|[.,!?;:¡¿"'«»]+$/g, "")
    .replace(/\s+/g, " ")
    .slice(0, 32);
}

/**
 * Normalizes a spoken or typed input against a bounded `InputSpec` using
 * a zero-latency local FR/EN phonetic & homophone dictionary.
 * Returns `null` if the input cannot be resolved within the spec's bounds.
 */
export function normalizeInputForSpec(
  raw: string | number,
  spec: InputSpec,
): number | string | null {
  if (spec.kind === "integer") {
    let parsed: number | null = null;
    if (typeof raw === "number" && Number.isInteger(raw)) {
      parsed = raw;
    } else {
      const cleaned = normalizeSpokenWord(raw);
      if (/^-?\d+$/.test(cleaned)) {
        parsed = Number.parseInt(cleaned, 10);
      } else if (Object.hasOwn(FR_EN_WORD_TO_INT, cleaned)) {
        parsed = FR_EN_WORD_TO_INT[cleaned] ?? null;
      }
    }

    if (parsed === null || Number.isNaN(parsed)) {
      return null;
    }
    if (parsed < spec.min || parsed > spec.max) {
      return null;
    }
    return parsed;
  }

  // Choice spec
  const cleaned = normalizeSpokenWord(raw);

  for (const option of spec.options) {
    const optNorm = normalizeSpokenWord(option.value);
    if (cleaned === optNorm) {
      return option.value;
    }
    if (option.aliases) {
      for (const alias of option.aliases) {
        if (cleaned === normalizeSpokenWord(alias)) {
          return option.value;
        }
      }
    }
  }

  const mappedAlias = Object.hasOwn(COMMAND_ALIASES, cleaned)
    ? COMMAND_ALIASES[cleaned]
    : undefined;
  if (mappedAlias) {
    const mappedNorm = normalizeSpokenWord(mappedAlias);
    for (const option of spec.options) {
      const optNorm = normalizeSpokenWord(option.value);
      const optAlias = Object.hasOwn(COMMAND_ALIASES, optNorm)
        ? normalizeSpokenWord(COMMAND_ALIASES[optNorm] ?? "")
        : optNorm;
      if (mappedNorm === optNorm || mappedNorm === optAlias) {
        return option.value;
      }
    }
  }

  if (spec.allowFreeText && cleaned.length > 0) {
    return cleaned;
  }

  return null;
}
