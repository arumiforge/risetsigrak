import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [action, rawEmail, target, codeOption, ...extra] = process.argv.slice(2);
const email = rawEmail?.trim().toLowerCase();
const codeFromEnv = codeOption === "--code-from-env";
if (!["grant", "revoke"].includes(action) || !email || email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !["--local", "--remote"].includes(target) || extra.length ||
    (codeOption !== undefined && (!codeFromEnv || action !== "grant"))) {
  console.error("Pemakaian: npm run account -- grant|revoke surel@example.com --local|--remote [--code-from-env]");
  process.exit(2);
}

const suppliedCode = process.env.SIGRAK_INVITE_CODE;
delete process.env.SIGRAK_INVITE_CODE;
if (codeFromEnv && (!suppliedCode || !/^[a-f0-9]{64}$/.test(suppliedCode))) {
  console.error("SIGRAK_INVITE_CODE harus berisi 64 karakter heksadesimal huruf kecil.");
  process.exit(2);
}
const code = action === "grant" ? (codeFromEnv ? suppliedCode : randomBytes(32).toString("hex")) : null;
const value = "'" + email.replaceAll("'", "''") + "'";
const digest = code ? createHash("sha256").update(code).digest("hex") : null;
const sql = code ? `
INSERT INTO accounts (email, access_hash) VALUES (${value}, '${digest}')
ON CONFLICT(email) DO UPDATE SET access_hash = excluded.access_hash, active = 1;`
  : `UPDATE accounts SET active = 0 WHERE email = ${value};`;
const revokeSessions = `DELETE FROM sessions WHERE account_id = (SELECT id FROM accounts WHERE email = ${value});`;
const config = target === "--remote" ? ".wrangler.production.json" : "wrangler.jsonc";
const folder = mkdtempSync(join(tmpdir(), "sigrak-access-"));
try {
  const file = join(folder, "account.sql");
  writeFileSync(file, sql + "\n" + revokeSessions + "\n", { mode: 0o600 });
  const run = spawnSync(process.execPath,
    ["node_modules/wrangler/bin/wrangler.js", "d1", "execute", "DB", target, "--config", config, "--file", file, "--yes"],
    { stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, WRANGLER_SEND_METRICS: "false" } });
  if (run.error) throw run.error;
  if (run.status !== 0) process.exitCode = run.status || 1;
  else if (code) console.log(codeFromEnv ? "Akses aktif." : code);
  else console.log("Akses dicabut.");
} finally {
  rmSync(folder, { recursive: true, force: true });
}
