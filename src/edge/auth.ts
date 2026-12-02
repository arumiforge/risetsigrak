import type { SubtleCrypto as WorkersSubtleCrypto } from "@cloudflare/workers-types/index";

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
const passwordIterations = 100_000;
const encoder = new TextEncoder();
const workerCrypto = crypto.subtle as WorkersSubtleCrypto;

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
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value))));
}

export function validCode(value: string) {
  return /^[a-f0-9]{64}$/.test(value);
}

export function newToken() {
  return hex(crypto.getRandomValues(new Uint8Array(32)));
}

function hex(bytes: Uint8Array) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

async function derivePassword(password: string, salt: string) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const derived = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: encoder.encode(salt), iterations: passwordIterations }, key, 256);
  return hex(new Uint8Array(derived));
}

export async function hashPassword(password: string) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  return `pbkdf2-sha256-100000$${salt}$${await derivePassword(password, salt)}`;
}

export async function matchesPassword(password: string, hash: string) {
  if (validCode(hash)) {
    // Existing invitations contain 32 random bytes encoded as a lowercase hex string.
    const code = password.trim();
    return validCode(code) && workerCrypto.timingSafeEqual(encoder.encode(hash), encoder.encode(await sha256(code)));
  }
  const match = /^pbkdf2-sha256-100000\$([a-f0-9]{32})\$([a-f0-9]{64})$/.exec(hash);
  if (!match) return false;
  const derived = await derivePassword(password, match[1]);
  return workerCrypto.timingSafeEqual(encoder.encode(match[2]), encoder.encode(derived));
}

export function loginName(value: FormDataEntryValue | null) {
  return typeof value === "string" && value.length <= 254 ? value.trim().toLowerCase() : "";
}

export function validUsername(username: string) {
  return /^[a-z0-9._-]{3,254}$/.test(username);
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
