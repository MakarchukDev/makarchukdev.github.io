import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { join, posix } from "node:path";
import sharp from "sharp";
import { esc, slugify } from "./util.js";

const EXT = /\.(png|jpe?g|webp|avif|gif|svg)$/i;
const WIDTHS = [480, 800, 1600];
const CACHE = "node_modules/.cache/images";
const norm = (s) => s.normalize("NFC").toLowerCase();
const decode = (s) => { try { return decodeURI(s); } catch { return s; } };

const warn = (text) => console.warn(process.env.GITHUB_ACTIONS ? `::warning::${text}` : `Увага: ${text}`);

/** Картинки з папки статей: зменшує, переводить у WebP, прибирає дані камери (зокрема місце зйомки) */
export function createImages({ folder, out, base }) {
  const files = existsSync(folder)
    ? readdirSync(folder, { recursive: true }).map((f) => f.replaceAll("\\", "/")).filter((f) => EXT.test(f)) : [];
  const done = new Map();

  // Спершу точний шлях, потім просто назва файлу в будь-якій підпапці
  const find = (ref) => {
    const path = norm(posix.normalize(decode(ref).replace(/^\.?\//, "")));
    return files.find((f) => norm(f) === path) ?? files.find((f) => norm(posix.basename(f)) === posix.basename(path));
  };

  async function prepare(file) {
    const data = readFileSync(join(folder, file));
    const name = `${slugify(posix.basename(file).replace(EXT, ""))}-${createHash("sha256").update(data).digest("hex").slice(0, 8)}`;
    const save = async (target, write) => {
      const cached = join(CACHE, target);
      if (!existsSync(cached)) { mkdirSync(CACHE, { recursive: true }); await write(cached); }
      mkdirSync(join(out, "images"), { recursive: true });
      copyFileSync(cached, join(out, "images", target));
      return `${base}images/${target}`;
    };
    const meta = await sharp(data).metadata();
    const { width, height } = meta.autoOrient ?? meta;

    // Векторні та анімовані лишаються як є
    if (meta.format === "svg" || meta.pages > 1) {
      const src = await save(name + file.match(EXT)[0].toLowerCase(), async (to) => copyFileSync(join(folder, file), to));
      return { src, full: src, width, height, og: meta.format === "svg" ? undefined : src };
    }
    const max = Math.min(width, WIDTHS.at(-1));
    const sizes = [...WIDTHS.filter((w) => w < max), max];
    const urls = await Promise.all(sizes.map((w) => save(`${name}-${w}.webp`, (to) => sharp(data).autoOrient().resize(w).webp({ quality: 82 }).toFile(to))));
    const og = await save(`${name}-og.jpg`, (to) => sharp(data).autoOrient().resize(1200, 630, { fit: "cover", position: "attention" }).flatten({ background: "#fff" }).jpeg({ quality: 82 }).toFile(to));
    return {
      src: urls[Math.min(1, urls.length - 1)], full: urls.at(-1), og,
      srcset: urls.map((u, i) => `${u} ${sizes[i]}w`).join(", "),
      width: max, height: Math.round(height * max / width)
    };
  }

  /** Повертає null для зовнішніх адрес і файлів, яких немає */
  async function get(ref, from) {
    if (/^([a-z][a-z\d+.-]*:|\/\/)/i.test(ref)) return null;
    const file = find(ref);
    if (!file) { warn(`${from}: немає картинки «${decode(ref)}»`); return null; }
    if (!done.has(file)) done.set(file, prepare(file).catch((e) => { warn(`${file}: не вдалося прочитати (${e.message})`); return null; }));
    return done.get(file);
  }

  /** Обкладинка: картинка з такою самою назвою, як у статті */
  const cover = (name) => {
    const file = files.find((f) => norm(posix.basename(f).replace(EXT, "")) === norm(name));
    return file ? get(file, name) : null;
  };
  return { get, cover };
}

/** Прості форми, які звичайний Markdown не розуміє: пробіли в назві та ![[фото.png]] */
export const fixImageSyntax = (text) => text.replace(
  /(^|\n)(```|~~~)[\s\S]*?(?:\n\2|$)|`[^`\n]*`|!\[([^\]\n]*)\]\(([^()<>"\n]* [^()<>"\n]*\.(?:png|jpe?g|webp|avif|gif|svg))\)|!\[\[([^\]|\n]+)(?:\|([^\]\n]*))?\]\]/gi,
  (all, _start, _fence, alt, path, wiki, wikiAlt) =>
    path ? `![${alt}](<${path.trim()}>)` : wiki ? `![${/^\d+(x\d+)?$/.test(wikiAlt ?? "") ? "" : wikiAlt ?? ""}](<${wiki.trim()}>)` : all);

export const img = (view, { alt = "", sizes = "(max-width: 900px) 100vw, 800px", eager = false } = {}) =>
  `<img src="${esc(view.src)}"${view.srcset ? ` srcset="${esc(view.srcset)}" sizes="${sizes}"` : ""} alt="${esc(alt)}"${view.width ? ` width="${view.width}" height="${view.height}"` : ""}${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">`;
