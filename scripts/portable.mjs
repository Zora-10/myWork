import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
const read = (name) => readFileSync("public/" + name, "utf8");
const { outputFiles } = await build({
  entryPoints: ["src/app.ts"],
  bundle: true,
  format: "iife",
  minify: true,
  write: false,
});
const code = outputFiles[0].text;
const digest = createHash("sha256").update(code).digest("base64");
const page = read("index.html")
  .replace(/<link rel="manifest"[^>]+>/, "")
  .replace(
    /<link rel="stylesheet"[^>]+>/,
    () => "<style>" + read("style.css") + "</style>",
  )
  .replace(
    "default-src 'self';",
    "default-src 'self'; script-src 'sha256-" + digest + "';",
  )
  .replace(
    /<script type="module"[^>]+><\/script>/,
    () => "<script>" + code + "</script>",
  );
mkdirSync("build", { recursive: true });
writeFileSync(
  "build/myWork.html",
  page + "\n<!--" + read("lucide-license.txt") + "-->",
);
