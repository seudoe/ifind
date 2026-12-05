/**
 * Server-side half of GET /api/health/deep, used by the production tests: can THIS deployment reach its database and
 * companion services, and which features are configured? Read-only. Returns booleans, status codes and host names,
 * never a secret value, a connection string or an upstream error body.
 */
import { createHash, timingSafeEqual } from "node:crypto";
import { internscraperUrl, resumeExtractorUrl, vectoriserUrl } from "@/lib/services";

export interface ServiceCheck {
  configured: boolean;
  ok: boolean;
  host: string | null;
  status: number | null;
  ms: number | null;
}

/** True only when HEALTH_CHECK_SECRET is set (16+ characters) and the caller sent exactly it. */
export function healthSecretMatches(given: string | null, expected = process.env.HEALTH_CHECK_SECRET): boolean {
  if (!expected || expected.length < 16 || !given) return false;
  const digest = (v: string) => createHash("sha256").update(v).digest();
  return timingSafeEqual(digest(given), digest(expected));
}

export async function checkService(base: string | undefined, path = "/health", fetchImpl: typeof fetch = fetch): Promise<ServiceCheck> {
  if (!base) return { configured: false, ok: false, host: null, status: null, ms: null };
  let host: string | null = null;
  const started = Date.now();
  try {
    host = new URL(base).host;
    const res = await fetchImpl(`${base}${path}`, { signal: AbortSignal.timeout(25_000), cache: "no-store" });
    await res.body?.cancel();
    return { configured: true, ok: res.ok, host, status: res.status, ms: Date.now() - started };
  } catch {
    return { configured: true, ok: false, host, status: null, ms: Date.now() - started };
  }
}

export async function checkCompanions() {
  const [internscraper, vectoriser, resumeExtractor] = await Promise.all([
    checkService(internscraperUrl()),
    checkService(vectoriserUrl()),
    checkService(resumeExtractorUrl()),
  ]);
  return { internscraper, vectoriser, resumeExtractor };
}

/** Which optional integrations have their variables set. Booleans only. */
export function configuredFeatures(env: Record<string, string | undefined> = process.env) {
  const has = (...names: string[]) => names.every((n) => Boolean(env[n]?.trim()));
  return {
    imagekit: has("IMAGEKIT_PUBLIC_KEY", "IMAGEKIT_PRIVATE_KEY", "IMAGEKIT_URL_ENDPOINT"),
    brevoEmail: has("BREVO_API_KEY", "BREVO_SENDER_EMAIL"),
    gemini: has("GEMINI_API_KEY"),
    openai: has("OPENAI_API_KEY"),
    groq: has("GROQ_API_KEY") || has("GROQ_API_KEYS"),
    linkedin: has("LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET"),
    upstash: has("UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"),
    internscraperApiKey: has("INTERNSCRAPER_API_KEY"),
    cron: has("CRON_SECRET"),
  };
}
