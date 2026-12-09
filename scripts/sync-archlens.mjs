#!/usr/bin/env node
// Copies the ArchLens viewer into public/archlens/, where the scan page shows
// it in a sandboxed iframe (src/components/app/architecture-map.tsx).
//
//   node scripts/sync-archlens.mjs <path to an ArchLens checkout>
//
// Use the same ArchLens commit as the backend's Dockerfile (ARCHLENS_REF), run
// `npm ci` in that checkout first (it puts the ELK layout engine in
// public/vendor), then commit public/archlens/. The commit is recorded in
// public/archlens/VERSION.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";

const src = process.argv[2];
if (!src) {
  console.error("usage: node scripts/sync-archlens.mjs <path to an ArchLens checkout>");
  process.exit(2);
}
const pub = path.join(src, "public");
for (const need of ["index.html", "js/app.js", "vendor/elk.bundled.js"]) {
  if (!existsSync(path.join(pub, need))) {
    console.error(`missing ${need} in ${pub} (run npm ci in the ArchLens checkout first)`);
    process.exit(1);
  }
}
const dest = path.join(import.meta.dirname, "..", "public", "archlens");
rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });
cpSync(pub, dest, { recursive: true });
// Embedded, the viewer lays out on the main thread; the 1.6 MB worker build is not loaded.
rmSync(path.join(dest, "vendor", "elk-worker.min.js"), { force: true });
let ref = "unknown";
try {
  ref = execFileSync("git", ["-C", src, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
} catch {
  /* not a git checkout */
}
writeFileSync(path.join(dest, "VERSION"), `${ref}\n`);
console.log(`ArchLens viewer ${ref} copied to ${dest}`);
