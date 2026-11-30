import { build } from "esbuild";

await build({
  entryPoints: ["src/edge/account.tsx"],
  outfile: process.argv[2],
  bundle: true,
  minify: true,
  format: "esm",
  platform: "browser",
  define: { "process.env.NODE_ENV": '"production"' },
});
