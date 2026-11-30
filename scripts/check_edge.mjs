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
const hash = createHash("sha256").update(code).digest("hex");
const archive = Buffer.from("arsip uji R2");
const dummyChallenge = "XXXX.DUMMY.TOKEN.XXXX";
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
globalThis.fetch = async (input, init) => {
  if (String(input) !== "https://challenges.cloudflare.com/turnstile/v0/siteverify") return fetchOriginal(input, init);
  const body = init?.body;
  return Response.json({ success: init?.method === "POST"
    && body?.get("secret") === "1x0000000000000000000000000000000AA"
    && body?.get("response") === "XXXX.DUMMY.TOKEN.XXXX" });
};
export default worker;
`);
  const sql = join(state, "test.sql");
  const zip = join(state, "test.zip");
  await writeFile(sql, `INSERT INTO accounts (email, access_hash) VALUES ('${email}', '${hash}');`);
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
  function login(fields, origin = base) {
    return request("/login", { method: "POST", headers: { Origin: origin }, body: new URLSearchParams(fields) });
  }

  let page;
  for (let attempt = 0; attempt < 100; attempt++) {
    if (worker.exitCode !== null) break;
    try { page = await request("/login"); break; } catch { await setTimeout(150); }
  }
  assert.equal(page?.status, 200, workerLog);
  const loginHtml = await page.text();
  assert.match(loginHtml, /Masuk ke panduan/);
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

  const wrong = await login({ email, code: "0".repeat(64), "cf-turnstile-response": dummyChallenge });
  assert.equal(wrong.status, 401, await wrong.text());
  const response = await login({ email, code, "cf-turnstile-response": dummyChallenge, next: chapter });
  assert.equal(response.status, 303, await response.text());
  assert.equal(response.headers.get("Location"), chapter);
  const cookie = response.headers.get("Set-Cookie");
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Lax/i);
  const headers = { Cookie: cookie.split(";")[0] };
  const reader = await request(chapter, { headers });
  assert.equal(reader.status, 200);
  assert.equal(reader.headers.get("Cache-Control"), "private, no-store");
  const readerHtml = await reader.text();
  assert.match(readerHtml, /id="edge-account"/);
  assert.match(readerHtml, /href="\/akun"/);
  assert.doesNotMatch(readerHtml, /src="[^\"]*(?:search-index|account)\.js"/);
  assert.match(await (await request("/akun", { headers })).text(), /uji@example\.com/);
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

  const replay = await login({ email, code, "cf-turnstile-response": dummyChallenge, next: "//example.com" });
  assert.equal(replay.status, 303);
  assert.equal(replay.headers.get("Location"), "/");
  const renewed = { Cookie: replay.headers.get("Set-Cookie").split(";")[0] };
  await writeFile(sql, `UPDATE accounts SET active = 0 WHERE email = '${email}';`);
  wrangler("d1", "execute", "DB", "--local", "--persist-to", state, "--file", sql, "--yes");
  assert.equal((await request(chapter, { headers: renewed })).status, 302);
  console.log("Lulus: rute privat, login Turnstile, sesi dan pencabutan D1, arsip R2, serta rute lama.");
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
