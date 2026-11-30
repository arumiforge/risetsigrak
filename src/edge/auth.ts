export type Bindings = {
  ASSETS: Fetcher;
  DB: D1Database;
  RELEASES: R2Bucket;
  TURNSTILE_SITE_KEY: string;
  TURNSTILE_SECRET_KEY?: string;
  PUBLIC_HOSTNAME?: string;
  RELEASE_ID: string;
  MODE: "development" | "production";
};

export const sessionAge = 8 * 60 * 60;
export const loginAction = "login";
const testSiteKey = "1x00000000000000000000AA";
const testSecretKey = "1x0000000000000000000000000000000AA";

export function cookieName(env: Bindings) {
  return env.MODE === "development" ? "sigrak_local_session" : "__Host-sigrak_session";
}

export function turnstileKeys(env: Bindings) {
  if (env.MODE === "development") return { site: testSiteKey, secret: testSecretKey };
  if (!env.PUBLIC_HOSTNAME || !env.TURNSTILE_SITE_KEY || !env.TURNSTILE_SECRET_KEY) return null;
  if ([env.TURNSTILE_SITE_KEY, env.TURNSTILE_SECRET_KEY].some(key => /^[123]x0{8}/.test(key))) return null;
  return { site: env.TURNSTILE_SITE_KEY, secret: env.TURNSTILE_SECRET_KEY };
}

export async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

export function validCode(value: string) {
  return /^[a-f0-9]{64}$/.test(value);
}

export function newToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function verifyTurnstile(env: Bindings, secret: string, token: string) {
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body: new URLSearchParams({ secret, response: token }),
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error("Turnstile Siteverify unavailable");
  const check = await response.json<{ success: boolean; hostname?: string; action?: string }>();
  return check.success === true && (env.MODE === "development" ||
    (check.hostname === env.PUBLIC_HOSTNAME && check.action === loginAction));
}
