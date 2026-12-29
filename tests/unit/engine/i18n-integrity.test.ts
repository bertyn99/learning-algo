import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const LOCALES_DIR = resolve(import.meta.dirname, "../../../i18n/locales");

/**
 * Lightweight recursive-descent JSON parser that reports duplicate object keys at any nesting depth.
 */
function findDuplicateJsonKeys(source: string): string[] {
  const duplicates: string[] = [];
  let i = 0;

  function skipWs(): void {
    while (i < source.length && /\s/.test(source[i]!)) i++;
  }

  function parseString(): string {
    i++; // opening quote
    let out = "";
    while (i < source.length) {
      const ch = source[i]!;
      if (ch === "\\") {
        const next = source[i + 1] ?? "";
        if (next === "u") {
          out += String.fromCharCode(Number.parseInt(source.slice(i + 2, i + 6), 16));
          i += 6;
        } else {
          out += next;
          i += 2;
        }
      } else if (ch === '"') {
        i++; // closing quote
        return out;
      } else {
        out += ch;
        i++;
      }
    }
    throw new Error("Unterminated JSON string");
  }

  function parseValue(path: string): void {
    skipWs();
    const ch = source[i];
    if (ch === "{") {
      i++;
      skipWs();
      const seen = new Set<string>();
      if (source[i] === "}") {
        i++;
        return;
      }
      while (i < source.length) {
        skipWs();
        const key = parseString();
        const fullKey = path ? `${path}.${key}` : key;
        if (seen.has(key)) {
          duplicates.push(fullKey);
        } else {
          seen.add(key);
        }
        skipWs();
        i++; // ':'
        parseValue(fullKey);
        skipWs();
        if (source[i] === ",") {
          i++;
        } else {
          i++; // '}'
          return;
        }
      }
    } else if (ch === "[") {
      i++;
      skipWs();
      if (source[i] === "]") {
        i++;
        return;
      }
      let idx = 0;
      while (i < source.length) {
        parseValue(`${path}[${idx++}]`);
        skipWs();
        if (source[i] === ",") {
          i++;
        } else {
          i++; // ']'
          return;
        }
      }
    } else if (ch === '"') {
      parseString();
    } else {
      while (i < source.length && !/[,\]}\s]/.test(source[i]!)) i++;
    }
  }

  parseValue("");
  return duplicates;
}

function collectLeafKeys(obj: Record<string, unknown>, prefix = ""): Map<string, string> {
  const map = new Map<string, string>();
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      for (const [nestedKey, nestedVal] of collectLeafKeys(
        value as Record<string, unknown>,
        fullKey,
      )) {
        map.set(nestedKey, nestedVal);
      }
    } else {
      map.set(fullKey, typeof value === "string" ? value : "");
    }
  }
  return map;
}

describe("i18n locale integrity", () => {
  it("has zero duplicate keys in fr.json and en.json at any depth", () => {
    const frRaw = readFileSync(resolve(LOCALES_DIR, "fr.json"), "utf8");
    const enRaw = readFileSync(resolve(LOCALES_DIR, "en.json"), "utf8");

    expect(findDuplicateJsonKeys(frRaw), "Duplicate keys found in fr.json").toEqual([]);
    expect(findDuplicateJsonKeys(enRaw), "Duplicate keys found in en.json").toEqual([]);
  });

  it("maintains full FR/EN leaf key parity and non-empty strings", () => {
    const fr = JSON.parse(readFileSync(resolve(LOCALES_DIR, "fr.json"), "utf8")) as Record<
      string,
      unknown
    >;
    const en = JSON.parse(readFileSync(resolve(LOCALES_DIR, "en.json"), "utf8")) as Record<
      string,
      unknown
    >;

    const frKeys = collectLeafKeys(fr);
    const enKeys = collectLeafKeys(en);

    const missingInEn = [...frKeys.keys()].filter((k) => !enKeys.has(k));
    const missingInFr = [...enKeys.keys()].filter((k) => !frKeys.has(k));

    expect(missingInEn, `Keys missing in en.json: ${missingInEn.join(", ")}`).toEqual([]);
    expect(missingInFr, `Keys missing in fr.json: ${missingInFr.join(", ")}`).toEqual([]);

    for (const [k, v] of frKeys) {
      expect(v.trim().length, `Empty fr.json value for ${k}`).toBeGreaterThan(0);
    }
    for (const [k, v] of enKeys) {
      expect(v.trim().length, `Empty en.json value for ${k}`).toBeGreaterThan(0);
    }
  });
});
