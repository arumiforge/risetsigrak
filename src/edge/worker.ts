import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import manifest from "../site/pages.json";
import { cookieName, hashPassword, loginName, matchesPassword, newToken, sessionAge, sha256, turnstileKeys, validCode, validUsername, verifyTurnstile, type Bindings } from "./auth";
import { accountPage, loginPage } from "./pages";

type Account = { id: number; email: string; username: string; access_hash: string; is_admin: number };
type Session = Account & { tokenHash: string };
type LoginSettings = { login_required: number; turnstile_enabled: number };
const app = new Hono<{ Bindings: Bindings; Variables: { session: Session } }>({ strict: true });
const chapterPaths = new Set(manifest.halaman.map(page => "/" + page.alamat));
const isReaderPage = (path: string) => chapterPaths.has(path) || /^\/ifp-konsep-[a-z0-9-]+\.html$/.test(path);
const oldChapter = "/12-peta-empat-situs.html";
const archivePath = "/unduh/panduan.zip";
const accountAssets = new Set(["/assets/scripts/account.js"]);
const publicAssets = new Set([
  "/assets/styles/tokens.css", "/assets/styles/base.css", "/assets/styles/edge.css", "/assets/scripts/login.js",
]);
const unixTime = () => Math.floor(Date.now() / 1000);
const readMethod = (method: string) => method === "GET" || method === "HEAD";
const loginWindow = 5 * 60;
const maxLoginAttempts = 12;
const accountColumns = "a.id, a.email, COALESCE(a.username, a.email) AS username, a.access_hash, a.is_admin";

async function getLoginSettings(db: D1Database) {
  const settings = await db.prepare("SELECT login_required, turnstile_enabled FROM login_settings WHERE id = 1").first<LoginSettings>();
  if (!settings) throw new Error("Login settings unavailable");
  return settings;
}

async function underLoginLimit(db: D1Database, client: string) {
  const windowStart = Math.floor(unixTime() / loginWindow) * loginWindow;
  const result = await db.prepare(`
    INSERT INTO login_attempts (window_start, client_hash, attempts) VALUES (?, ?, 1)
    ON CONFLICT (window_start, client_hash) DO UPDATE SET attempts = attempts + 1 WHERE attempts < ?
  `).bind(windowStart, await sha256(client), maxLoginAttempts).run();
  return result.meta.changes === 1;
}

async function readForm(request: Request) {
  if (request.headers.get("Content-Type")?.split(";", 1)[0].trim().toLowerCase() !== "application/x-www-form-urlencoded") {
    return new Response("Format formulir tidak didukung.", { status: 415 });
  }
  try {
    return await request.formData();
  } catch {
    return new Response("Formulir tidak dapat dibaca.", { status: 400 });
  }
}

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

app.get("/login", async c => {
  const { turnstile_enabled } = await getLoginSettings(c.env.DB);
  const keys = turnstile_enabled ? turnstileKeys(c.env) : null;
  return loginPage(keys?.site ?? null, safeNext(c.req.query("next")), turnstile_enabled && !keys ? 503 : 200);
});

app.post("/login", bodyLimit({ maxSize: 8192 }), async c => {
  const { turnstile_enabled } = await getLoginSettings(c.env.DB);
  const keys = turnstile_enabled ? turnstileKeys(c.env) : null;
  if (turnstile_enabled && !keys) return loginPage(null, "/", 503);
  const form = await readForm(c.req.raw);
  if (form instanceof Response) return form;
  const next = safeNext(form.get("next"));
  const username = loginName(form.get("username") ?? form.get("email"));
  const password = form.get("password") ?? form.get("code");
  const loginError = (status: number, error: string) =>
    loginPage(keys?.site ?? null, next, status, { error, username });
  if (!username || typeof password !== "string" || !password || password.length > 256) {
    return loginError(400, "Periksa nama pengguna dan kata sandi.");
  }
  if (keys) {
    const challenge = form.get("cf-turnstile-response");
    if (typeof challenge !== "string" || !challenge || challenge.length > 2048) {
      return loginError(400, "Selesaikan pemeriksaan Turnstile sebelum masuk.");
    }
    try {
      if (!await verifyTurnstile(c.env, keys.secret, challenge)) {
        return loginError(400, "Pemeriksaan Turnstile belum berhasil. Coba lagi.");
      }
    } catch {
      return loginError(503, "Pemeriksaan Turnstile sedang tidak tersedia. Coba lagi.");
    }
  } else if (!await underLoginLimit(c.env.DB, c.req.header("CF-Connecting-IP") ?? "local")) {
    const response = await loginError(429, "Terlalu banyak percobaan masuk. Coba lagi dalam beberapa menit.");
    response.headers.set("Retry-After", String(loginWindow - unixTime() % loginWindow));
    return response;
  }
  const account = await c.env.DB.prepare(`
    SELECT ${accountColumns} FROM accounts a
    WHERE COALESCE(a.username, a.email) COLLATE NOCASE = ? AND a.active = 1
  `).bind(username).first<Account>();
  const badCredentials = "Nama pengguna atau kata sandi tidak sesuai.";
  if (!account || !await matchesPassword(password, account.access_hash)) return loginError(401, badCredentials);
  const token = newToken();
  const tokenHash = await sha256(token);
  const cookie = cookieName(c.env);
  const previous = getCookie(c, cookie);
  const insert = c.env.DB.prepare(`
    INSERT INTO sessions (token_hash, account_id, expires_at)
    SELECT ?, id, ? FROM accounts
    WHERE id = ? AND COALESCE(username, email) COLLATE NOCASE = ? AND access_hash = ? AND active = 1
      AND (? = 1 OR (SELECT turnstile_enabled FROM login_settings WHERE id = 1) = 0)
  `).bind(tokenHash, unixTime() + sessionAge, account.id, username, account.access_hash, turnstile_enabled);
  const result = await insert.run();
  if (!result.meta.changes) return loginError(409, "Pengaturan masuk berubah. Coba lagi.");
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
  const reader = path === "/" || isReaderPage(path) || path === oldChapter;
  const page = reader || path === "/akun";
  const asset = path.startsWith("/assets/");
  const accountAction = method === "POST" && ["/akun/kredensial", "/akun/akses", "/logout"].includes(path);
  if (!(readMethod(method) && (page || asset || path === archivePath)) && !accountAction) {
    return c.notFound();
  }
  const token = getCookie(c, cookieName(c.env));
  if (token && validCode(token)) {
    const tokenHash = await sha256(token);
    const account = await c.env.DB.prepare(`
      SELECT ${accountColumns} FROM sessions s JOIN accounts a ON a.id = s.account_id
      WHERE s.token_hash = ? AND s.expires_at > ? AND a.active = 1
    `).bind(tokenHash, unixTime()).first<Account>();
    if (account) {
      c.set("session", { ...account, tokenHash });
      await next();
      return;
    }
  }
  if ((reader || (asset && !accountAssets.has(path))) && !(await getLoginSettings(c.env.DB)).login_required) {
    await next();
    return;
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

async function showAccount(env: Bindings, session: Session, feedback: { notice?: string; error?: string } = {}, status = 200) {
  const settings = await getLoginSettings(env.DB);
  return accountPage({
    username: session.username,
    admin: session.is_admin === 1,
    loginRequired: settings.login_required === 1,
    turnstileEnabled: settings.turnstile_enabled === 1,
    turnstileConfigured: turnstileKeys(env) !== null,
  }, feedback, status);
}

app.get("/akun", c => {
  const notice = c.req.query("tersimpan");
  return showAccount(c.env, c.get("session"), {
    notice: notice === "kredensial" ? "Kredensial masuk diperbarui." : notice === "akses" ? "Pengaturan akses disimpan." : undefined,
  });
});

app.post("/akun/kredensial", bodyLimit({ maxSize: 8192 }), async c => {
  const session = c.get("session");
  const form = await readForm(c.req.raw);
  if (form instanceof Response) return form;
  const username = loginName(form.get("username"));
  const current = form.get("currentPassword");
  const password = form.get("newPassword") ?? "";
  const confirmation = form.get("confirmPassword") ?? "";
  const error = (status: number, message: string) => showAccount(c.env, session, { error: message }, status);
  if (username !== session.email && !validUsername(username)) {
    return error(400, "Gunakan nama pengguna yang valid atau surel undangan Anda.");
  }
  if (typeof current !== "string" || !current || current.length > 256) return error(400, "Isi kata sandi saat ini.");
  if (typeof password !== "string" || (password && (password.length < 15 || password.length > 256))) {
    return error(400, "Kata sandi baru harus berisi 15–256 karakter.");
  }
  if (password !== confirmation) return error(400, "Konfirmasi kata sandi baru belum cocok.");
  if (!await matchesPassword(current, session.access_hash)) return error(400, "Kata sandi saat ini tidak sesuai.");
  if (!password && username === session.username) return c.redirect("/akun", 303);
  const db = c.env.DB;
  const [updated] = await db.batch([
    db.prepare(`
      UPDATE OR IGNORE accounts SET username = ?, access_hash = ?
      WHERE id = ? AND active = 1 AND access_hash = ? AND COALESCE(username, email) = ?
        AND EXISTS (SELECT 1 FROM sessions WHERE token_hash = ? AND account_id = accounts.id AND expires_at > ?)
    `).bind(username, password ? await hashPassword(password) : session.access_hash,
      session.id, session.access_hash, session.username, session.tokenHash, unixTime()),
    // In this transaction, changes() is the result of the credential update above.
    db.prepare("DELETE FROM sessions WHERE account_id = ? AND token_hash <> ? AND changes() = 1")
      .bind(session.id, session.tokenHash),
  ]);
  if (!updated.meta.changes) return error(409, "Nama pengguna sudah dipakai atau akun telah berubah.");
  return c.redirect("/akun?tersimpan=kredensial", 303);
});

app.post("/akun/akses", bodyLimit({ maxSize: 8192 }), async c => {
  const session = c.get("session");
  if (!session.is_admin) return c.text("Pengaturan ini hanya untuk administrator.", 403);
  const form = await readForm(c.req.raw);
  if (form instanceof Response) return form;
  const login = form.get("loginRequired");
  const turnstile = form.get("turnstileEnabled");
  const error = (status: number, message: string) => showAccount(c.env, session, { error: message }, status);
  if ((login !== "0" && login !== "1") || (turnstile !== "0" && turnstile !== "1")) {
    return error(400, "Pilih pengaturan akses dan Turnstile.");
  }
  if (turnstile === "1" && !turnstileKeys(c.env)) return error(400, "Kunci Turnstile belum tersedia.");
  const result = await c.env.DB.prepare(`
    UPDATE login_settings SET login_required = ?, turnstile_enabled = ? WHERE id = 1
      AND EXISTS (SELECT 1 FROM sessions s JOIN accounts a ON a.id = s.account_id
        WHERE s.token_hash = ? AND s.expires_at > ? AND a.active = 1 AND a.is_admin = 1)
  `).bind(Number(login), Number(turnstile), session.tokenHash, unixTime()).run();
  if (!result.meta.changes) return c.text("Sesi administrator diperlukan.", 403);
  return c.redirect("/akun?tersimpan=akses", 303);
});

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
  const session = c.get("session");
  const reader = new HTMLRewriter()
    .on("head", { element(element) {
      element.append('<link rel="stylesheet" href="/assets/styles/edge.css">', { html: true });
    } })
    .on("#chapters", { element(element) {
      const label = session ? "Akun" : "Masuk";
      element.before(`<div id="edge-account"><a class="edge-button edge-account-trigger" href="/akun">${label}</a></div>`, { html: true });
    } });
  if (session) reader.on("body", { element(element) {
    element.setAttribute("data-account-email", session.username);
  } });
  return reader.transform(response);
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
    const now = unixTime();
    await env.DB.batch([
      env.DB.prepare("DELETE FROM sessions WHERE expires_at <= ?").bind(now),
      env.DB.prepare("DELETE FROM login_attempts WHERE window_start < ?").bind(now - loginWindow),
    ]);
  },
} satisfies ExportedHandler<Bindings>;
