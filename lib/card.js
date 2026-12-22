import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { esc } from "./util.js";

const FONT = "@expo-google-fonts/jetbrains-mono";
const fontFiles = ["400Regular/JetBrainsMono_400Regular.ttf", "700Bold/JetBrainsMono_700Bold.ttf"]
  .map((f) => fileURLToPath(import.meta.resolve(`${FONT}/${f}`)));
const CACHE = "node_modules/.cache/images";
const WIDTH = 940, HEIGHT = 340; // місце під заголовок
const ADVANCE = 0.6; // ширина літери моноширинного шрифту відносно розміру

/** Розбиває заголовок на рядки не довші за max символів. Перший рядок коротший на «# » */
export function wrap(text, max) {
  const lines = [""];
  for (const word of text.split(/\s+/)) {
    const limit = lines.length === 1 ? max - 2 : max;
    const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
    if (next.length <= limit || !lines.at(-1)) lines[lines.length - 1] = next; else lines.push(word);
  }
  return lines;
}

/** Найбільший розмір, з яким заголовок уміщається */
export function fit(title) {
  for (let size = 76; ; size -= 4) {
    const lines = wrap(title, Math.floor(WIDTH / (size * ADVANCE)));
    const wide = Math.max(...lines.map((l, i) => (l.length + (i ? 0 : 2)) * size * ADVANCE));
    if (size <= 32 || (wide <= WIDTH && lines.length * size * 1.3 <= HEIGHT)) return { size, lines };
  }
}

const svg = ({ title, file, tags = [], name }) => {
  const { size, lines } = fit(title);
  const step = size * 1.3, top = 150 + (HEIGHT - lines.length * step) / 2 + size;
  const rows = lines.map((l, i) => {
    const y = top + i * step;
    return `<text x="118" y="${y}" font-size="26" fill="#6e7681" text-anchor="end">${i + 1}</text>
<text x="160" y="${y}" font-size="${size}" font-weight="700" fill="#f0f6fc" xml:space="preserve">${i ? "" : '<tspan fill="#4493f8"># </tspan>'}${esc(l)}</text>`;
  }).join("");
  const last = lines.at(-1).length + (lines.length === 1 ? 2 : 0);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" font-family="JetBrains Mono">
<rect width="1200" height="630" fill="#151b23"/>
<rect x="40" y="40" width="1120" height="550" rx="20" fill="#0d1117" stroke="#3d444d" stroke-width="2"/>
<path d="M41 116V60a19 19 0 0 1 19-19h1080a19 19 0 0 1 19 19v56z" fill="#212830"/>
<circle cx="82" cy="78" r="11" fill="#ff5f57"/><circle cx="116" cy="78" r="11" fill="#febc2e"/><circle cx="150" cy="78" r="11" fill="#28c840"/>
<text x="196" y="87" font-size="26" fill="#9198a1">${esc(file)}</text>
${rows}
<rect x="${164 + last * size * ADVANCE}" y="${top + (lines.length - 1) * step - size * 0.86}" width="6" height="${size * 1.12}" fill="#4493f8"/>
<path d="M41 524h1118v46a19 19 0 0 1-19 19H60a19 19 0 0 1-19-19z" fill="#0969da"/>
<text x="76" y="567" font-size="28" font-weight="700" fill="#fff">${esc(name)}</text>
<text x="1124" y="567" font-size="26" fill="#fff" text-anchor="end">${esc(tags.slice(0, 3).join(", "))}</text>
</svg>`;
};

/** Малює картинку 1200×630 для соцмереж і повертає її адресу */
export function createCards({ out, base, name }) {
  return ({ slug, ...card }) => {
    const source = svg({ ...card, name });
    const file = `og-${slug}-${createHash("sha256").update(source).digest("hex").slice(0, 8)}.png`;
    const cached = join(CACHE, file);
    if (!existsSync(cached)) {
      mkdirSync(CACHE, { recursive: true });
      writeFileSync(cached, new Resvg(source, { font: { fontFiles, loadSystemFonts: false, defaultFontFamily: "JetBrains Mono" } }).render().asPng());
    }
    mkdirSync(join(out, "images"), { recursive: true });
    copyFileSync(cached, join(out, "images", file));
    return `${base}images/${file}`;
  };
}
