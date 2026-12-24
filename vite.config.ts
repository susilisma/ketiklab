import { readFileSync, readdirSync, writeFileSync } from "node:fs";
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
    // index.html names the entry bundle and CSS; a lazily loaded chunk (the account panel) is named only inside the
    // bundle, so every file of dist/assets is listed too (emptyOutDir: they are all this build's)
    const assets = Array.from(html.matchAll(/(?:src|href)="\.?\/?(assets\/[^"]+)"/g), (m) => "./" + m[1])
      .concat(readdirSync(resolve("dist/assets")).sort().map((f) => "./assets/" + f));
    writeFileSync(file, readFileSync(file, "utf8")
      .replace(/const VERSION = "[^"]*"/, `const VERSION = "kl-${stamp}"`)
      .replace(/const ASSETS = \[\]/, `const ASSETS = ${JSON.stringify(Array.from(new Set(assets)))}`));
    // the bundle these lists were published with (App.tsx, keysOnServer)
    const entry = /src="\.?\/?(assets\/[^"]+\.js)"/.exec(html)?.[1];
    if (!entry) throw new Error("dist/index.html names no bundle");
    writeFileSync(resolve("dist/data/build.json"), JSON.stringify({ entry }));
  },
});

export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss(), swVersion()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
