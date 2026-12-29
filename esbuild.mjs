import { build } from "esbuild";

await build({
  entryPoints: ["src/vscode/extension.ts"], bundle: true, platform: "node", format: "cjs",
  target: "node20", external: ["vscode"], outfile: "dist/extension.js", mainFields: ["module", "main"], minify: true,
});
await build({
  entryPoints: ["src/webview/main.ts"], bundle: true, platform: "browser", format: "iife",
  target: "es2022", outfile: "dist/webview.js", minify: true,
});
