import { readFileSync, writeFileSync } from "node:fs";

const config = JSON.parse(readFileSync("wrangler.jsonc", "utf8"));
const defaults = JSON.parse(readFileSync(new URL("./production-defaults.json", import.meta.url), "utf8"));
function required(name, pattern) {
  const value = process.env[name]?.trim() || defaults[name];
  if (!value || !pattern.test(value)) throw new Error(`Nilai ${name} belum tersedia atau salah format.`);
  return value;
}

const hostname = required("CLOUDFLARE_PUBLIC_HOSTNAME", /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9][a-z0-9-]{1,62}$/);
const databaseId = required("CLOUDFLARE_D1_DATABASE_ID", /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i);
const siteKey = required("TURNSTILE_SITE_KEY", /^(?![123]x0{8})[a-zA-Z0-9_-]{16,120}$/);
const releaseId = required("RELEASE_ID", /^[a-f0-9]{40}$/);
const workersDev = hostname.endsWith(".workers.dev");

if (process.env.TURNSTILE_SECRET_KEY !== undefined &&
    !/^(?![123]x0{8})[a-zA-Z0-9_-]{16,120}$/.test(process.env.TURNSTILE_SECRET_KEY)) {
  throw new Error("Gunakan Secret Key Turnstile produksi dengan format yang benar.");
}
if (databaseId === config.d1_databases[0].database_id) {
  throw new Error("Gunakan ID database D1 produksi.");
}
if (workersDev && !new RegExp(`^${config.name}\\.[a-z0-9-]+\\.workers\\.dev$`).test(hostname)) {
  throw new Error(`Gunakan hostname ${config.name}.<subdomain-akun>.workers.dev.`);
}

config.vars = { MODE: "production", RELEASE_ID: releaseId, PUBLIC_HOSTNAME: hostname, TURNSTILE_SITE_KEY: siteKey };
config.d1_databases[0].database_id = databaseId;
config.workers_dev = workersDev;
if (!workersDev) config.routes = [{ pattern: hostname, custom_domain: true }];
config.secrets = { required: ["TURNSTILE_SECRET_KEY"] };
writeFileSync(".wrangler.production.json", JSON.stringify(config, null, 2) + "\n");
