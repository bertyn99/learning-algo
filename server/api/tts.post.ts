import type { H3Event } from "h3";
import { defineEventHandler, getRequestIP, readBody, setHeader, setResponseStatus } from "h3";
import { z } from "zod";

const TtsRequestSchema = z.object({
  text: z.string().trim().min(1).max(80),
  lang: z.enum(["fr", "en"]).default("fr"),
});

const UpstreamTtsResponseSchema = z.object({
  ok: z.boolean().optional(),
  url: z
    .string()
    .refine((u) => u.startsWith("https://") || u.startsWith("/"), "Invalid TTS audio URL")
    .optional(),
  fallback: z.string().optional(),
});

const BLOCKED_STEMS = [
  "fuck",
  "shit",
  "bitch",
  "asshole",
  "merde",
  "putain",
  "connard",
  "salope",
  "encul",
  "fdp",
  "ntm",
];

const ALLOWED_GAME_WORDS = new Set([
  "avance",
  "avancer",
  "forward",
  "move",
  "go",
  "droite",
  "right",
  "gauche",
  "left",
  "saute",
  "sauter",
  "jump",
  "allume",
  "allumer",
  "light",
  "open",
  "ouvre",
  "ouvrir",
  "lumiere",
  "plus",
  "moins",
  "higher",
  "lower",
  "ok",
  "oui",
  "non",
  "yes",
  "no",
  "stop",
  "echo",
  "rune",
  "nord",
  "sud",
  "est",
  "ouest",
  "north",
  "south",
  "east",
  "west",
  "soleil",
  "lune",
  "etoile",
  "sun",
  "moon",
  "star",
]);

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;
const rateLimitBuckets = new Map<string, number[]>();

function isRateLimited(clientKey: string): boolean {
  const now = Date.now();
  const existing = rateLimitBuckets.get(clientKey) ?? [];
  const recent = existing.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateLimitBuckets.set(clientKey, recent);
    return true;
  }
  recent.push(now);
  rateLimitBuckets.set(clientKey, recent);
  if (rateLimitBuckets.size > 500) {
    for (const [key, timestamps] of rateLimitBuckets.entries()) {
      if (timestamps.every((ts) => now - ts >= RATE_LIMIT_WINDOW_MS)) {
        rateLimitBuckets.delete(key);
      }
    }
  }
  return false;
}

function foldForModeration(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function hasBlockedContent(text: string): boolean {
  const folded = foldForModeration(text);
  const compact = folded.replace(/[^a-z0-9]/g, "");
  const words = folded.split(/\s+/).map((w) => w.replace(/[^a-z0-9]/g, ""));
  return BLOCKED_STEMS.some(
    (stem) => compact.includes(stem) || words.some((word) => word.includes(stem)),
  );
}

function isAllowedForExternalTts(normalized: string): boolean {
  if (/^-?\d{1,3}$/.test(normalized)) {
    return true;
  }
  const tokens = foldForModeration(normalized)
    .split(/\s+/)
    .map((w) => w.replace(/[^a-z0-9]/g, ""))
    .filter(Boolean);
  return (
    tokens.length > 0 && tokens.every((tok) => ALLOWED_GAME_WORDS.has(tok) || /^\d{1,3}$/.test(tok))
  );
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function readServerEnv(event: H3Event, key: string): string | undefined {
  const cfEnv = (event.context as { cloudflare?: { env?: Record<string, unknown> } }).cloudflare
    ?.env;
  if (cfEnv && typeof cfEnv[key] === "string" && cfEnv[key].length > 0) {
    return cfEnv[key];
  }
  if (typeof process !== "undefined" && process.env?.[key]) {
    return process.env[key];
  }
  return undefined;
}

export default defineEventHandler(async (event) => {
  const clientIp = getRequestIP(event, { xForwardedFor: true }) ?? "anonymous";
  if (isRateLimited(clientIp)) {
    setResponseStatus(event, 429);
    return {
      ok: false,
      error: "RATE_LIMITED",
    };
  }

  let body: unknown;
  try {
    body = await readBody(event);
  } catch {
    setResponseStatus(event, 400);
    return {
      ok: false,
      error: "INVALID_TTS_REQUEST",
    };
  }

  const parsed = TtsRequestSchema.safeParse(body);
  if (!parsed.success) {
    setResponseStatus(event, 400);
    return {
      ok: false,
      error: "INVALID_TTS_REQUEST",
    };
  }

  const { text, lang } = parsed.data;
  if (hasBlockedContent(text)) {
    setResponseStatus(event, 400);
    return {
      ok: false,
      error: "CONTENT_FILTERED",
    };
  }

  const normalized = text.toLowerCase().replace(/\s+/g, " ");
  const numericVal = /^\d+$/.test(normalized) ? Number.parseInt(normalized, 10) : null;

  // Serve pre-baked static phrasebook only when static Voipi assets are explicitly enabled
  const staticEnabled = readServerEnv(event, "VOIPI_STATIC_ENABLED") === "true";
  if (staticEnabled && numericVal !== null && numericVal >= 0 && numericVal <= 20) {
    return {
      ok: true,
      cached: true,
      url: `/audio/voipi/${lang}/${numericVal}.mp3`,
    };
  }

  const voipiEndpoint = readServerEnv(event, "VOIPI_TTS_URL");
  const voipiKey = readServerEnv(event, "VOIPI_API_KEY");

  // RGPD Art. 8: never forward arbitrary free-form child text to external TTS APIs
  if (!voipiEndpoint || !voipiKey || !isAllowedForExternalTts(normalized)) {
    return {
      ok: true,
      fallback: "browser_speech",
      text: normalized,
      lang,
    };
  }

  const cache =
    typeof caches !== "undefined" && "default" in caches
      ? (caches as unknown as { default: Cache }).default
      : null;

  const hash = await sha256Hex(`${lang}:${normalized}`);
  const cacheKeyUrl = `https://algorune.tts.cache/${hash}`;

  if (cache) {
    try {
      const cachedRes = await cache.match(cacheKeyUrl);
      if (cachedRes) {
        setHeader(event, "X-TTS-Cache", "HIT");
        return await cachedRes.json();
      }
    } catch {
      // Proceed to upstream on cache read error
    }
  }

  try {
    const upstream = await fetch(voipiEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${voipiKey}`,
      },
      body: JSON.stringify({ text: normalized, lang }),
      signal: AbortSignal.timeout(5000),
    });

    if (!upstream.ok) {
      return {
        ok: true,
        fallback: "browser_speech",
        text: normalized,
        lang,
      };
    }

    const rawPayload: unknown = await upstream.json();
    const validated = UpstreamTtsResponseSchema.safeParse(rawPayload);
    if (!validated.success || !validated.data.url) {
      return {
        ok: true,
        fallback: "browser_speech",
        text: normalized,
        lang,
      };
    }

    const responsePayload = {
      ok: true,
      url: validated.data.url,
    };

    if (cache) {
      const putPromise = cache
        .put(
          cacheKeyUrl,
          new Response(JSON.stringify(responsePayload), {
            headers: {
              "Content-Type": "application/json",
              "Cache-Control": "public, max-age=604800",
            },
          }),
        )
        .catch(() => {});
      const waitUntil = (event as { waitUntil?: (p: Promise<unknown>) => void }).waitUntil;
      if (typeof waitUntil === "function") {
        waitUntil.call(event, putPromise);
      } else {
        await putPromise;
      }
    }

    return responsePayload;
  } catch {
    return {
      ok: true,
      fallback: "browser_speech",
      text: normalized,
      lang,
    };
  }
});
