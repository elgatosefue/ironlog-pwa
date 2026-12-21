// Only needed after you edit something in src/. Run: npm install && npm run build
import { build } from "esbuild";
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

await build({ entryPoints: ["src/main.jsx"], bundle: true, minify: true, format: "iife", jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' }, outfile: "app.js" });
execSync("npx @tailwindcss/cli -i src/styles.css -o styles.css --minify", { stdio: "inherit" });

// A new cache name makes installed phones pick up the new files.
const hash = createHash("sha256");
for (const f of ["index.html", "styles.css", "app.js", "manifest.json", "icons/icon-192.png"]) hash.update(readFileSync(f));
writeFileSync("sw.js", readFileSync("sw.js", "utf8").replace(/const VERSION = "[^"]*"/, `const VERSION = "${hash.digest("hex").slice(0, 10)}"`));
