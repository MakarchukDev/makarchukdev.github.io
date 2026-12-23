import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import sharp from "sharp";
import config from "./site.config.js";
import { analyticsSettings, statsUrl } from "./lib/analytics.js";
import { createCards } from "./lib/card.js";
import { loadFolder } from "./lib/content.js";
import { createImages } from "./lib/images.js";
import { templates } from "./lib/templates.js";
import { siteUrl, slugify } from "./lib/util.js";

const OUT = "dist";
const url = siteUrl(config);
const analytics = analyticsSettings(config.analytics);
const stats = statsUrl(process.env.STATS_URL ?? config.stats);
const base = new URL(url).pathname;
rmSync(OUT, { recursive: true, force: true });
const options = { base, tags: Object.keys(config.tags), images: createImages({ folder: "posts", out: OUT, base }), drafts: process.env.DRAFTS === "1" };
const result = createHash("sha256");
const files = new Map();
const write = (path, text) => { files.set(path, text); result.update(path + text); };

const posts = await loadFolder("posts", options);
// Сторінка про приватність потрібна, лише коли ввімкнено якийсь сервіс
const allPages = await loadFolder("pages", options);
const intro = allPages.find((p) => p.slug === "home"); // текст головної, а не окрема сторінка
const pages = allPages.filter((p) => p !== intro && (analytics || stats || p.slug !== "privacy"));
for (const p of pages) {
  // <!-- if stats --> … <!-- end --> лишається, лише коли це ввімкнено
  p.html = p.html.replace(/<!-- if (\w+) -->([\s\S]*?)<!-- end -->/g, (_, name, text) => ({ stats, cookies: analytics })[name] ? text : "")
    .replace("<p>{{services}}</p>", () => `<ul>${analytics.services.map((s) => `<li>${s}</li>`).join("")}</ul>`);
}

// Для соцмереж. Статті: своє фото або картинка із заголовком. Головна, сторінки й теги: social.png
const card = createCards({ out: OUT, base, name: config.name });
let social;
if (existsSync("social.png")) {
  const jpg = await sharp("social.png").resize(1200, 630, { fit: "cover" }).flatten({ background: "#fff" }).jpeg({ quality: 88, chromaSubsampling: "4:4:4" }).toBuffer();
  const file = `images/social-${createHash("sha256").update(jpg).digest("hex").slice(0, 8)}.jpg`;
  mkdirSync(join(OUT, "images"), { recursive: true });
  writeFileSync(join(OUT, file), jpg);
  social = base + file;
}
const cardFor = (p) => card({ slug: p.slug, title: p.title, file: p.source.split("/").pop(), tags: p.tags });
for (const p of posts) p.og = p.image?.og ?? cardFor(p);
for (const p of pages) p.og = p.image?.og ?? social ?? cardFor(p);
const homeCard = social ?? card({ slug: "home", title: config.title, file: "README.md" });

const css = readFileSync("assets/style.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s*\n\s*/g, "");
const js = readFileSync("assets/app.js", "utf8") + readFileSync("assets/analytics.js", "utf8") + readFileSync("assets/404.js", "utf8");
const version = createHash("sha256").update(css + js).digest("hex").slice(0, 8);
const html = templates({ config, url, version, pages, analytics, stats, homeCard });

const tags = new Map();
for (const p of posts) for (const t of p.tags) tags.set(t, [...(tags.get(t) ?? []), p]);

cpSync("assets", OUT, { recursive: true });
write("style.css", css);
write("index.html", html.home(posts, intro?.html));
write("blog/index.html", html.blog(posts, [...tags.keys()]));
write("404.html", html.notFound());
for (const p of posts) write(`posts/${p.slug}/index.html`, html.post(p, posts));
for (const p of pages) write(`${p.slug}/index.html`, html.page(p));
for (const [name, list] of tags) write(`tags/${slugify(name)}/index.html`, html.tag(name, list));
write("feed.xml", html.feed(posts));
write("sitemap.xml", html.sitemap([
  ["", new Date(Math.max(...[...posts, ...(intro ? [intro] : [])].map((p) => p.updated)))],
  ["blog/", posts[0] && new Date(Math.max(...posts.map((p) => p.updated)))],
  ...posts.map((p) => [`posts/${p.slug}/`, p.updated]),
  ...pages.map((p) => [`${p.slug}/`, p.updated]),
  ...[...tags].filter(([, list]) => list.length > 1).map(([name, list]) => [`tags/${slugify(name)}/`, list[0].updated])
]));
write("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${url}sitemap.xml\n`);
// Відбиток збірки. За ним щогодинна перевірка бачить, чи є що публікувати, а сторінка в браузері, чи вона не застаріла
const build = result.digest("hex");
files.set("build.txt", build);
for (const [path, text] of files) {
  const file = join(OUT, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text.replace("__BUILD__", build));
}

console.log(`Готово: статей ${posts.length}, сторінок ${pages.length}, тегів ${tags.size}. ${url}${analytics ? `\nУвімкнено: ${analytics.services.join(", ")}` : ""}`);
