// Construit le prototype web autonome : moteur compilé + millésime, inlinés dans proto/page.html.
import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const { outputFiles } = await build({
  entryPoints: ["src/index.ts"],
  bundle: true,
  format: "iife",
  globalName: "Moteur",
  target: "es2020",
  minify: true,
  write: false,
});
const moteur = outputFiles[0].text;
const millesime = readFileSync("data/millesime-plf2027.json", "utf8");
const page = readFileSync("proto/page.html", "utf8").replace(
  "<script>/*MOTEUR*/</script>",
  () => `<script>${moteur}\nwindow.MILLESIME = ${millesime};</script>`,
);
mkdirSync("dist", { recursive: true });
writeFileSync("dist/budget-de-la-nation.html", page);
console.log(`dist/budget-de-la-nation.html (${(page.length / 1024).toFixed(0)} Ko)`);
