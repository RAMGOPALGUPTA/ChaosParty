import fs from "node:fs";
import path from "node:path";
import { build } from "vite";
const root = "dist/client";
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".mp3": "audio/mpeg",
  ".css": "text/css",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".webp": "image/webp",
  ".txt": "text/plain",
};
const assets = {};
for (const name of fs.readdirSync(root, { recursive: true })) {
  const file = path.join(root, name);
  if (!fs.statSync(file).isFile()) continue;
  assets["/" + name.split(path.sep).join("/")] = [
    mime[path.extname(name)],
    fs.readFileSync(file, "base64"),
  ];
}
await build({
  configFile: false,
  publicDir: false,
  build: {
    target: "es2022",
    outDir: "dist/server",
    emptyOutDir: true,
    lib: {
      entry: "backend/worker.js",
      formats: ["es"],
      fileName: () => "index.js",
    },
    rollupOptions: {
      output: { banner: "const ASSET_TABLE=" + JSON.stringify(assets) + ";" },
    },
  },
});
if (fs.existsSync(".openai/hosting.json")) {
  fs.mkdirSync("dist/.openai", { recursive: true });
  fs.copyFileSync(".openai/hosting.json", "dist/.openai/hosting.json");
  fs.cpSync("drizzle", "dist/drizzle", { recursive: true });
}
