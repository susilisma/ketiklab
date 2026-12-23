import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// base: "./" keeps asset URLs relative so the build works at
// https://<user>.github.io/<repo>/ without hard-coding the repo name.
// public/sw.js is copied verbatim, so without a per-build VERSION every deploy
// ships byte-identical worker code, the browser never reinstalls it, and caches
// from earlier deploys are never dropped. The hashed bundle files are stamped in
// as well: the worker precaches them, so the app opens offline right after a
// deploy instead of only after a second online visit.
const swVersion = () => ({
  name: "sw-version",
  apply: "build" as const,
  closeBundle() {
    const file = resolve("dist/sw.js");
    const stamp = Date.now().toString(36);
    const html = readFileSync(resolve("dist/index.html"), "utf8");
    const assets = Array.from(html.matchAll(/(?:src|href)="\.?\/?(assets\/[^"]+)"/g), (m) => "./" + m[1]);
    writeFileSync(file, readFileSync(file, "utf8")
      .replace(/const VERSION = "[^"]*"/, `const VERSION = "kl-${stamp}"`)
      .replace(/const ASSETS = \[\]/, `const ASSETS = ${JSON.stringify(Array.from(new Set(assets)))}`));
  },
});

// supabase-js builds a realtime and a storage client in createClient (and a functions client on demand);
// the app uses auth and PostgREST alone, so those three libraries are bundled as the stubs in
// src/supabase-unused.ts. Types still come from the real packages.
const unusedSupabase = resolve("src/supabase-unused.ts");

export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss(), swVersion()],
  resolve: {
    alias: {
      "@supabase/realtime-js": unusedSupabase,
      "@supabase/storage-js": unusedSupabase,
      "@supabase/functions-js": unusedSupabase,
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
