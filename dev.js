// Локальний перегляд: npm run dev. Після збереження файлу сайт збирається знову.
import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { readdirSync, statSync, watch } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const PORT = 4321, BASE = "/blog/";
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".xml": "application/xml", ".txt": "text/plain", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" };
const build = () => spawnSync(process.execPath, ["build.js"], { stdio: "inherit", env: { ...process.env, DRAFTS: "1", SITE_URL: `http://localhost:${PORT}${BASE}` } });

// Windows повідомляє й про читання файлів, тому порівнюємо час зміни та розмір
const WATCHED = ["posts", "pages", "assets", "lib", "site.config.js"];
const stamp = () => WATCHED.flatMap((path) => statSync(path).isDirectory()
  ? readdirSync(path, { recursive: true }).map((f) => join(path, f)) : [path])
  .map((f) => { const s = statSync(f, { throwIfNoEntry: false }); return s?.isFile() ? `${f}:${s.mtimeMs}:${s.size}` : ""; }).join();

let timer, last = stamp();
build();
const check = () => {
  const now = stamp();
  if (now === last) return;
  last = now;
  build();
};
for (const path of WATCHED) watch(path, { recursive: true }, () => { clearTimeout(timer); timer = setTimeout(check, 150); });

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://localhost");
  if (!pathname.startsWith(BASE)) return res.writeHead(302, { location: BASE }).end();
  let file = normalize(decodeURIComponent(pathname.slice(BASE.length))).replace(/^(\.\.[/\\])+/, "");
  if (file === "." || /[/\\]$/.test(file)) file = join(file, "index.html");
  const send = (code, name, body) => res.writeHead(code, { "content-type": `${TYPES[extname(name)] ?? "application/octet-stream"}; charset=utf-8`, "cache-control": "no-store" }).end(body);
  try { send(200, file, await readFile(join("dist", file))); }
  catch { send(404, "404.html", await readFile("dist/404.html").catch(() => "404")); }
}).listen(PORT, "127.0.0.1", () => console.log(`http://localhost:${PORT}${BASE}`));
