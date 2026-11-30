import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import manifest from "../site/pages.json";
import { cookieName, newToken, sessionAge, sha256, turnstileKeys, validCode, verifyTurnstile, type Bindings } from "./auth";
import { accountPage, loginPage } from "./pages";

type Session = { email: string; tokenHash: string };
const app = new Hono<{ Bindings: Bindings; Variables: { session: Session } }>({ strict: true });
const chapterPaths = new Set(manifest.halaman.map(page => "/" + page.alamat));
const isReaderPage = (path: string) => chapterPaths.has(path) || /^\/ifp-konsep-[a-z0-9-]+\.html$/.test(path);
const oldChapter = "/12-peta-empat-situs.html";
const archivePath = "/unduh/panduan.zip";
const publicAssets = new Set([
  "/assets/styles/tokens.css", "/assets/styles/base.css", "/assets/styles/edge.css", "/assets/scripts/login.js",
]);
const unixTime = () => Math.floor(Date.now() / 1000);
const readMethod = (method: string) => method === "GET" || method === "HEAD";

function safeNext(value: unknown) {
  if (typeof value !== "string" || value.length > 1024 || /[\\\u0000-\u0020]/.test(value)) return "/";
  const [path] = value.split(/[?#]/, 1);
  return path === "/" || path === "/akun" || path === oldChapter || path === archivePath || isReaderPage(path)
    ? value : "/";
}

app.use("*", async (c, next) => {
  await next();
  c.header("Cache-Control", "private, no-store");
  c.header("X-Content-Type-Options", "nosniff");
  c.header("X-Robots-Tag", "noindex, nofollow");
  c.header("Referrer-Policy", "same-origin");
  c.header("Content-Security-Policy", [
    "default-src 'self'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
    "script-src 'self' https://challenges.cloudflare.com", "frame-src https://challenges.cloudflare.com",
    "style-src 'self' 'unsafe-inline'", "img-src 'self' data: https:",
  ].join("; "));
});

app.use("*", async (c, next) => {
  const url = new URL(c.req.url);
  const trustedAddress = c.env.MODE === "development"
    ? ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    : url.protocol === "https:" && url.hostname === c.env.PUBLIC_HOSTNAME;
  if (!trustedAddress) {
    return c.text("Alamat panduan tidak tersedia.", 421);
  }
  if (c.req.method === "POST" && c.req.header("Origin") !== url.origin) {
    return c.text("Asal permintaan tidak diizinkan.", 403);
  }
  await next();
});

app.get("/login", c => {
  const keys = turnstileKeys(c.env);
  return loginPage(keys?.site ?? null, safeNext(c.req.query("next")), keys ? 200 : 503);
});

app.post("/login", bodyLimit({ maxSize: 8192 }), async c => {
  const keys = turnstileKeys(c.env);
  if (!keys) return loginPage(null, "/", 503);
  if (!c.req.header("Content-Type")?.startsWith("application/x-www-form-urlencoded")) {
    return c.text("Format formulir tidak didukung.", 415);
  }
  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    return c.text("Formulir tidak dapat dibaca.", 400);
  }
  const next = safeNext(form.get("next"));
  const address = form.get("email");
  const email = typeof address === "string" && address.length <= 254 ? address.trim() : "";
  const code = form.get("code");
  const challenge = form.get("cf-turnstile-response");
  const loginError = (status: number, error: string) =>
    loginPage(keys.site, next, status, { error, email: email.includes("@") ? email : undefined });
  if (!email || typeof code !== "string" || !validCode(code.trim())) {
    return loginError(400, "Periksa surel dan kode akses.");
  }
  if (typeof challenge !== "string" || !challenge || challenge.length > 2048) {
    return loginError(400, "Selesaikan pemeriksaan Turnstile sebelum masuk.");
  }
  let verified: boolean;
  try {
    verified = await verifyTurnstile(c.env, keys.secret, challenge);
  } catch {
    return loginError(503, "Pemeriksaan Turnstile sedang tidak tersedia. Coba lagi.");
  }
  if (!verified) {
    return loginError(400, "Pemeriksaan Turnstile belum berhasil. Coba lagi.");
  }
  const token = newToken();
  const tokenHash = await sha256(token);
  const cookie = cookieName(c.env);
  const previous = getCookie(c, cookie);
  const insert = c.env.DB.prepare(
    "INSERT INTO sessions (token_hash, account_id, expires_at) SELECT ?, id, ? FROM accounts WHERE email = ? AND access_hash = ? AND active = 1",
  ).bind(tokenHash, unixTime() + sessionAge, email.toLowerCase(), await sha256(code.trim()));
  const result = await insert.run();
  if (!result.meta.changes) return loginError(401, "Surel atau kode akses tidak sesuai.");
  if (previous && validCode(previous)) {
    await c.env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256(previous)).run();
  }
  setCookie(c, cookie, token, {
    path: "/", httpOnly: true, sameSite: "Lax", secure: c.env.MODE !== "development", maxAge: sessionAge,
  });
  return c.redirect(next, 303);
});

app.use("*", async (c, next) => {
  const url = new URL(c.req.url);
  const method = c.req.method;
  const path = url.pathname;
  if (readMethod(method) && publicAssets.has(path)) return c.env.ASSETS.fetch(c.req.raw);
  const page = path === "/" || isReaderPage(path) || path === oldChapter || path === "/akun";
  const asset = path.startsWith("/assets/");
  if (!(readMethod(method) && (page || asset || path === archivePath)) && !(path === "/logout" && method === "POST")) {
    return c.notFound();
  }
  const token = getCookie(c, cookieName(c.env));
  if (token && validCode(token)) {
    const tokenHash = await sha256(token);
    const account = await c.env.DB.prepare(
      "SELECT a.email FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token_hash = ? AND s.expires_at > ? AND a.active = 1",
    ).bind(tokenHash, unixTime()).first<{ email: string }>();
    if (account) {
      c.set("session", { email: account.email, tokenHash });
      await next();
      return;
    }
  }
  if (page || path === archivePath) {
    return c.redirect("/login?" + new URLSearchParams({ next: safeNext(path + url.search) }), 302);
  }
  return c.text("Sesi diperlukan.", 401);
});

app.post("/logout", async c => {
  await c.env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(c.get("session").tokenHash).run();
  deleteCookie(c, cookieName(c.env), { path: "/", httpOnly: true, sameSite: "Lax", secure: c.env.MODE !== "development" });
  return c.redirect("/login", 303);
});

app.get("/akun", c => accountPage(c.get("session").email));

app.get(archivePath, async c => {
  const key = `panduan/${c.env.RELEASE_ID}.zip`;
  const head = c.req.raw.method === "HEAD";
  const archive = head ? await c.env.RELEASES.head(key) : await c.env.RELEASES.get(key);
  if (!archive) return c.text("Arsip panduan belum tersedia.", 404);
  return new Response("body" in archive ? archive.body as ReadableStream : null, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Length": String(archive.size),
      "Content-Disposition": 'attachment; filename="panduan-riset-sigrak.zip"',
    },
  });
});

app.get(oldChapter, c => c.redirect("/12-peta-situs-riset.html" + new URL(c.req.url).search, 301));

app.get("*", async c => {
  const url = new URL(c.req.url);
  if (url.pathname === "/") url.pathname = "/index.html";
  const response = await c.env.ASSETS.fetch(new Request(url, c.req.raw));
  if (!response.ok || !isReaderPage(url.pathname) || !response.body) return response;
  const email = c.get("session").email;
  // The signed-in reader gets an account link that reader.js enhances on demand.
  return new HTMLRewriter()
    .on("head", { element(element) {
      element.append('<link rel="stylesheet" href="/assets/styles/edge.css">', { html: true });
    } })
    .on("#chapters", { element(element) {
      element.before('<div id="edge-account"><a class="edge-button edge-account-trigger" href="/akun">Akun</a></div>', { html: true });
    } })
    .on("body", { element(element) {
      element.setAttribute("data-account-email", email);
    } })
    .transform(response);
});

app.notFound(async c => {
  const asset = await c.env.ASSETS.fetch(new URL("/404.html", c.req.url));
  return new Response(asset.body, { status: 404, headers: { "Content-Type": "text/html; charset=utf-8" } });
});

app.onError((error, c) => {
  console.error(JSON.stringify({ message: "Gagal menangani permintaan panduan", error: error.name }));
  return c.text("Panduan sedang tidak tersedia. Coba lagi nanti.", 503);
});

export default {
  fetch: app.fetch,
  async scheduled(_event: ScheduledController, env: Bindings) {
    await env.DB.prepare("DELETE FROM sessions WHERE expires_at <= ?").bind(unixTime()).run();
  },
} satisfies ExportedHandler<Bindings>;
