import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout } from "node:timers/promises";

const state = await mkdtemp(join(tmpdir(), "sigrak-edge-"));
await mkdir(".wrangler", { recursive: true });
const fixture = await mkdtemp(".wrangler/sigrak-edge-fixture-");
const env = { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "true" };
const cli = "node_modules/wrangler/bin/wrangler.js";
const email = "uji@example.com";
const code = randomBytes(32).toString("hex");
const adminEmail = "pengelola@example.com";
const adminCode = randomBytes(32).toString("hex");
const reservedUsername = "pengguna-lain";
const hash = value => createHash("sha256").update(value).digest("hex");
const archive = Buffer.from("arsip uji R2");
const newChallenge = () => `XXXX.DUMMY.${randomBytes(8).toString("hex")}.XXXX`;
let worker;
let workerLog = "";

function wrangler(...args) {
  const result = spawnSync(process.execPath, [cli, ...args], { env, encoding: "utf8", timeout: 60000 });
  assert.equal(result.status, 0, result.error?.message ?? result.stdout + result.stderr);
}

async function freePort() {
  const server = createServer();
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  return port;
}

try {
  const entry = join(fixture, "worker.mjs");
  await writeFile(entry, `
import worker from "../../src/edge/worker.ts";
const fetchOriginal = globalThis.fetch;
const usedTokens = new Set();
globalThis.fetch = async (input, init) => {
  if (String(input) !== "https://challenges.cloudflare.com/turnstile/v0/siteverify") return fetchOriginal(input, init);
  const body = init?.body;
  const token = body?.get("response");
  const success = init?.method === "POST"
    && body?.get("secret") === "1x0000000000000000000000000000000AA"
    && /^XXXX[.]DUMMY[.][a-f0-9]{16}[.]XXXX$/.test(token)
    && !usedTokens.has(token);
  if (success) usedTokens.add(token);
  return Response.json({ success, action: "login", hostname: "127.0.0.1" });
};
export default worker;
`);
  const sql = join(state, "test.sql");
  const zip = join(state, "test.zip");
  await writeFile(sql, `
INSERT INTO accounts (email, access_hash) VALUES ('${email}', '${hash(code)}');
INSERT INTO accounts (email, access_hash, is_admin) VALUES ('${adminEmail}', '${hash(adminCode)}', 1);
INSERT INTO accounts (email, access_hash, username) VALUES ('pengguna@example.com', '${hash(code)}', '${reservedUsername}');
`);
  await writeFile(zip, archive);
  wrangler("d1", "migrations", "apply", "DB", "--local", "--persist-to", state);
  wrangler("d1", "execute", "DB", "--local", "--persist-to", state, "--file", sql, "--yes");
  wrangler("r2", "object", "put", "risetsigrak-releases/panduan/local.zip", "--local", "--persist-to", state, "--file", zip);
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  worker = spawn(process.execPath, [cli, "dev", entry, "--local", "--ip", "127.0.0.1", "--port", String(port), "--inspector-port", "0", "--persist-to", state], { env });
  for (const stream of [worker.stdout, worker.stderr]) stream.on("data", part => { workerLog += part; });

  function request(path, init) {
    return fetch(base + path, { redirect: "manual", signal: AbortSignal.timeout(12000), ...init });
  }
  function post(path, fields, headers, origin = base) {
    return request(path, { method: "POST", headers: { ...headers, Origin: origin }, body: new URLSearchParams(fields) });
  }
  function login(fields, origin = base, headers) {
    return post("/login", fields, headers, origin);
  }
  function sessionHeaders(response) {
    const cookie = response.headers.get("Set-Cookie");
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Lax/i);
    return { Cookie: cookie.split(";")[0] };
  }

  let page;
  for (let attempt = 0; attempt < 100; attempt++) {
    if (worker.exitCode !== null) break;
    try { page = await request("/login"); break; } catch { await setTimeout(150); }
  }
  assert.equal(page?.status, 200, workerLog);
  const loginHtml = await page.text();
  assert.match(loginHtml, /Masuk ke panduan/);
  assert.match(loginHtml, /name="username"/);
  assert.match(loginHtml, /name="password"/);
  assert.match(loginHtml, /id="login-widget"/);
  assert.match(loginHtml, /<button[^>]*type="submit"[^>]*disabled/);
  assert.equal((await request("/assets/scripts/login.js")).status, 200);
  const chapter = "/17-sistem-presensi-sekolah.html";
  for (const path of ["/", "/index.html", chapter, "/akun", "/unduh/panduan.zip", "/12-peta-empat-situs.html"]) {
    const response = await request(path);
    assert.equal(response.status, 302, path);
    assert.equal(new URL(response.headers.get("Location"), base).searchParams.get("next"), path);
    assert.equal(response.headers.get("Cache-Control"), "private, no-store");
    await response.body?.cancel();
  }
  for (const path of ["/assets/scripts/search-index.js", "/assets/scripts/ifp-search.js", "/assets/scripts/account.js", "/assets/situntas/alur-jurnal.webp"]) {
    assert.equal((await request(path)).status, 401, path);
  }
  assert.equal((await request("/assets/styles/edge.css")).status, 200);
  assert.equal((await request("/README.md")).status, 404);
  assert.equal((await request("/%31%37-sistem-presensi-sekolah.html")).status, 404);
  assert.equal((await login({ email, code }, "https://example.com")).status, 403);
  const incomplete = await login({ email, code });
  assert.equal(incomplete.status, 400);
  const incompleteHtml = await incomplete.text();
  assert.match(incompleteHtml, /Selesaikan pemeriksaan Turnstile/);
  assert.ok(incompleteHtml.includes(`value="${email}"`));
  assert.ok(!incompleteHtml.includes(code));
  assert.equal((await login({ email, code, "cf-turnstile-response": "invalid" })).status, 400);

  const wrong = await login({ email, code: "0".repeat(64), "cf-turnstile-response": newChallenge() });
  assert.equal(wrong.status, 401, await wrong.text());
  const redeemedChallenge = newChallenge();
  const response = await login({ email, code, "cf-turnstile-response": redeemedChallenge, next: chapter });
  assert.equal(response.status, 303, await response.text());
  assert.equal(response.headers.get("Location"), chapter);
  const headers = sessionHeaders(response);
  const replay = await login({ email, code, "cf-turnstile-response": redeemedChallenge });
  assert.equal(replay.status, 400);
  assert.equal(replay.headers.get("Set-Cookie"), null);
  const reader = await request(chapter, { headers });
  assert.equal(reader.status, 200);
  assert.equal(reader.headers.get("Cache-Control"), "private, no-store");
  const readerHtml = await reader.text();
  const readerHeader = readerHtml.match(/<header class="studio-header">.*?<\/header>/s)?.[0] ?? "";
  assert.match(readerHeader, /<a id="edge-account"[^>]*href="\/akun">Akun<\/a>/);
  assert.doesNotMatch(readerHtml, /src="[^\"]*(?:search-index|account)\.js"/);
  const accountHtml = await (await request("/akun", { headers })).text();
  assert.match(accountHtml, /uji@example\.com/);
  assert.match(accountHtml, /action="\/akun\/kredensial"/);
  assert.doesNotMatch(accountHtml, /action="\/akun\/akses"/);
  const publicSettings = { loginRequired: "0", turnstileEnabled: "0" };
  assert.equal((await post("/akun/akses", publicSettings, headers)).status, 403);
  const index = await request("/assets/scripts/search-index.js", { headers });
  assert.equal(index.status, 200);
  assert.equal(index.headers.get("Cache-Control"), "private, no-store");
  await index.body?.cancel();
  assert.equal((await request("/assets/scripts/account.js", { headers })).status, 200);
  assert.equal((await request("/12-peta-empat-situs.html", { headers })).headers.get("Location"), "/12-peta-situs-riset.html");
  assert.equal((await request("/tidak-ada.html", { headers })).status, 404);
  const download = await request("/unduh/panduan.zip", { headers });
  assert.equal(download.headers.get("Content-Type"), "application/zip");
  assert.equal(download.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(Buffer.from(await download.arrayBuffer()), archive);

  assert.equal((await request("/logout", { method: "POST", headers })).status, 403);
  const logout = await request("/logout", { method: "POST", headers: { ...headers, Origin: base } });
  assert.equal(logout.status, 303);
  assert.equal((await request(chapter, { headers })).status, 302);

  const safeRedirect = await login({ email, code, "cf-turnstile-response": newChallenge(), next: "//example.com" });
  assert.equal(safeRedirect.status, 303);
  assert.equal(safeRedirect.headers.get("Location"), "/");
  const renewed = sessionHeaders(safeRedirect);
  await writeFile(sql, `UPDATE accounts SET active = 0 WHERE email = '${email}';`);
  wrangler("d1", "execute", "DB", "--local", "--persist-to", state, "--file", sql, "--yes");
  assert.equal((await request(chapter, { headers: renewed })).status, 302);

  const adminLogin = () => login({ username: adminEmail, password: adminCode, "cf-turnstile-response": newChallenge() });
  const adminResponse = await adminLogin();
  assert.equal(adminResponse.status, 303, await adminResponse.text());
  const adminHeaders = sessionHeaders(adminResponse);
  const otherAdminResponse = await adminLogin();
  assert.equal(otherAdminResponse.status, 303, await otherAdminResponse.text());
  const otherAdminHeaders = sessionHeaders(otherAdminResponse);
  const adminHtml = await (await request("/akun", { headers: adminHeaders })).text();
  assert.match(adminHtml, /action="\/akun\/akses"/);
  assert.match(adminHtml, /name="loginRequired"/);
  assert.match(adminHtml, /name="turnstileEnabled"/);
  assert.equal((await post("/akun/akses", publicSettings, adminHeaders, "https://example.com")).status, 403);

  const username = "pengelola-baru";
  const password = "Contoh kata sandi panjang untuk pengujian";
  const credentials = { username, currentPassword: adminCode, newPassword: password, confirmPassword: password };
  assert.equal((await post("/akun/kredensial", credentials, adminHeaders, "https://example.com")).status, 403);
  assert.equal((await post("/akun/kredensial", { ...credentials, currentPassword: code }, adminHeaders)).status, 400);
  assert.equal((await post("/akun/kredensial", { ...credentials, confirmPassword: "berbeda" }, adminHeaders)).status, 400);
  assert.equal((await post("/akun/kredensial", { ...credentials, username: email }, adminHeaders)).status, 400);
  assert.equal((await post("/akun/kredensial", { ...credentials, username: reservedUsername }, adminHeaders)).status, 409);
  assert.equal((await request("/akun", { headers: otherAdminHeaders })).status, 200);
  const changed = await post("/akun/kredensial", credentials, adminHeaders);
  assert.equal(changed.status, 303, await changed.text());
  assert.equal(changed.headers.get("Location"), "/akun?tersimpan=kredensial");
  const updatedAccount = await request(changed.headers.get("Location"), { headers: adminHeaders });
  assert.equal(updatedAccount.status, 200);
  const updatedHtml = await updatedAccount.text();
  assert.ok(updatedHtml.includes(username));
  assert.ok(!updatedHtml.includes(password));
  assert.equal((await request("/akun", { headers: otherAdminHeaders })).status, 302);

  const deactivateTurnstile = await post("/akun/akses", { ...publicSettings, loginRequired: "1" }, adminHeaders);
  assert.equal(deactivateTurnstile.status, 303, await deactivateTurnstile.text());
  assert.equal((await request(chapter)).status, 302);
  const simpleLogin = await request("/login");
  assert.equal(simpleLogin.status, 200);
  const simpleLoginHtml = await simpleLogin.text();
  assert.doesNotMatch(simpleLoginHtml, /id="login-widget"|\/assets\/scripts\/login\.js/);
  assert.doesNotMatch(simpleLoginHtml, /<button[^>]*type="submit"[^>]*disabled/);
  assert.equal((await login({ username: adminEmail, password: adminCode })).status, 401);
  const newLogin = await login({ username, password });
  assert.equal(newLogin.status, 303, await newLogin.text());

  const client = { "CF-Connecting-IP": "198.51.100.11" };
  for (let attempt = 0; attempt < 12; attempt++) {
    const rejected = await login({ username: "uji-pembatas", password }, base, client);
    assert.equal(rejected.status, 401, await rejected.text());
  }
  const throttled = await login({ username, password }, base, client);
  assert.equal(throttled.status, 429, await throttled.text());
  assert.match(throttled.headers.get("Retry-After"), /^[1-9][0-9]*$/);
  assert.equal(throttled.headers.get("Set-Cookie"), null);
  assert.equal((await login({ username, password }, base, { "CF-Connecting-IP": "198.51.100.12" })).status, 303);

  const deactivateLogin = await post("/akun/akses", publicSettings, adminHeaders);
  assert.equal(deactivateLogin.status, 303, await deactivateLogin.text());
  assert.equal(deactivateLogin.headers.get("Location"), "/akun?tersimpan=akses");
  for (const path of ["/", chapter, "/assets/scripts/search-index.js", "/assets/situntas/alur-jurnal.webp"]) {
    const result = await request(path);
    assert.equal(result.status, 200, path);
    assert.equal(result.headers.get("Cache-Control"), "private, no-store");
    await result.body?.cancel();
  }
  for (const path of ["/akun", "/unduh/panduan.zip"]) {
    const result = await request(path);
    assert.equal(result.status, 302, path);
    assert.equal(new URL(result.headers.get("Location"), base).searchParams.get("next"), path);
  }
  assert.equal((await post("/logout", {}, {})).status, 401);
  assert.equal((await request("/assets/scripts/account.js")).status, 401);
  assert.equal((await request("/README.md")).status, 404);

  const restoreSettings = await post("/akun/akses", { loginRequired: "1", turnstileEnabled: "1" }, adminHeaders);
  assert.equal(restoreSettings.status, 303, await restoreSettings.text());
  assert.equal((await request(chapter)).status, 302);
  assert.equal((await request("/assets/scripts/search-index.js")).status, 401);
  assert.match(await (await request("/login")).text(), /id="login-widget"/);
  assert.equal((await login({ username, password })).status, 400);
  assert.equal((await login({ username, password, "cf-turnstile-response": newChallenge() }, base, client)).status, 303);
  console.log("Lulus: rute akses, kredensial akun, pengaturan admin, Turnstile, sesi D1, arsip R2, dan rute lama.");
} catch (error) {
  console.error(workerLog);
  throw error;
} finally {
  if (worker && worker.exitCode === null) {
    const exited = new Promise(resolve => worker.once("exit", resolve));
    worker.kill();
    await exited;
  }
  await Promise.all([state, fixture].map(path => rm(path, { recursive: true, force: true })));
}
