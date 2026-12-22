import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, posix } from "node:path";
import { Marked } from "marked";
import { bundledLanguages, createHighlighter } from "shiki";
import { fileIcon, icon } from "./icons.js";
import { fixImageSyntax, img } from "./images.js";
import { clip, esc, kyivDate, plain, slugify } from "./util.js";

const THEMES = { light: "github-light-default", dark: "github-dark-default" };
const ALERTS = { NOTE: "Примітка", TIP: "Порада", IMPORTANT: "Важливо", WARNING: "Увага", CAUTION: "Обережно" };
const ALERT_ICONS = { NOTE: "info", TIP: "light-bulb", IMPORTANT: "report", WARNING: "alert", CAUTION: "stop" };
const COPY = `<button class="copy" type="button" title="Копіювати код">${icon("copy")}${icon("check")}<span>Копіювати</span></button>`;

/** Необов'язковий блок «ключ: значення» між --- на початку файлу */
export function frontmatter(source) {
  const text = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const block = text.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
  if (!block) return { meta: {}, body: text };
  const meta = {};
  for (const line of block[1].split("\n")) {
    const pair = line.match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/);
    if (pair) meta[pair[1].toLowerCase()] = pair[2].replace(/^(["'])(.*)\1$/, "$2");
  }
  return { meta, body: text.slice(block[0].length) };
}

/** Звичайний .txt: окремий короткий рядок без крапки стає заголовком */
export const textToMarkdown = (text) => text.trim().split(/\n\s*\n/).map((part, i) =>
  !part.includes("\n") && part.length <= 80 && /^[\p{L}\d«"]/u.test(part) && !/[.,;:]$/.test(part)
    ? `${i ? "##" : "#"} ${part}` : part).join("\n\n");

/** Теги: з файлу або ті, що є в заголовку чи хоча б тричі в тексті */
export function findTags(meta, title, text, known) {
  if (meta.tags) return meta.tags.replace(/^\[|\]$/g, "").split(",").map((t) => t.trim().replace(/^["']|["']$/g, "")).filter(Boolean);
  const count = (tag, where) => where.match(new RegExp(`(?<![\\p{L}\\d])${tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\d])`, "giu"))?.length ?? 0;
  return known.map((tag) => ({ tag, score: count(tag, title) * 10 + count(tag, text) }))
    .filter((t) => t.score >= 3).sort((a, b) => b.score - a.score).slice(0, 3).map((t) => t.tag);
}

/** Час читання: 180 слів за хвилину, 3 секунди на рядок коду, 8 секунд на картинку */
export function readingStats(text, codes, html) {
  const words = text.match(/[\p{L}\d][\p{L}\d'’-]*/gu)?.length ?? 0;
  const lines = codes.reduce((n, c) => n + c.text.split("\n").filter((l) => l.trim()).length, 0);
  const pictures = html.match(/<img /g)?.length ?? 0;
  return { words, minutes: Math.max(1, Math.round(words / 180 + lines * 3 / 60 + pictures * 8 / 60)) };
}

/** Дата додавання та останньої зміни беруться з git */
function fileDates(path) {
  try {
    const log = execFileSync("git", ["log", "--follow", "--format=%aI", "--", path], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
      .trim().split("\n").filter(Boolean);
    if (log.length) return { date: new Date(log.at(-1)), updated: new Date(log[0]) };
  } catch { /* git недоступний */ }
  const { mtime } = statSync(path);
  return { date: mtime, updated: mtime };
}

let highlighter;
async function highlight(code, lang) {
  highlighter ??= createHighlighter({ themes: Object.values(THEMES), langs: [] });
  const shiki = await highlighter;
  const known = lang in bundledLanguages;
  if (known) await shiki.loadLanguage(lang);
  return shiki.codeToHtml(code, { lang: known ? lang : "text", themes: THEMES, defaultColor: false });
}

/** Вікно редактора з трьома кнопками, як на macOS */
export const codeWindow = ({ name, lang, html }) =>
  `<figure class="window"><figcaption><span class="lights"></span><span class="file">${fileIcon(lang)}${esc(name)}</span>${COPY}</figcaption>${html}</figure>`;

// Назви на кшталт «image» чи «IMG_2041.jpg» підписом не показуємо
const isCaption = (s) => s && !/^(image|img|photo|screenshot|зображення|фото)?[\s\d_.:()-]*$|\.(png|jpe?g|webp|avif|gif|svg)$|^(img|dsc|screenshot)[_\s-]/i.test(s);

async function render(body, { base, images, source }, extraTitle) {
  const toc = [], used = new Set(), codes = [];
  let image = null;
  body = fixImageSyntax(body);
  // Відносні шляхи в Markdown мають працювати і на GitHub, і на сайті
  const local = (href) => {
    if (/^(?:[a-z][a-z\d+.-]*:|[/#])/i.test(href)) return href;
    const [, path, hash] = href.match(/^([^#]*)(#.*)?$/);
    const clean = posix.normalize(posix.join("posts", decodeURI(path)));
    const [, folder, name] = clean.match(/^(posts|pages)\/([^/]+)\.(?:md|txt)$/) ?? [];
    return base + (name ? `${folder === "posts" ? "posts/" : ""}${postSlug(name).slug}/` : encodeURI(clean)) + (hash ?? "");
  };
  const md = new Marked({
    gfm: true,
    async: true,
    async walkTokens(t) {
      if (t.type === "image") {
        t.view = await images?.get(t.href, source) ?? { src: local(t.href), full: local(t.href), og: local(t.href) };
        image ??= t.view;
      }
      if (t.type !== "code") return;
      const [lang = "", ...rest] = (t.lang ?? "").trim().split(/\s+/);
      t.view = { lang: lang.toLowerCase() || "text", name: rest.join(" ") || lang || "text", html: await highlight(t.text, lang.toLowerCase()), text: t.text };
      codes.push(t.view);
    },
    renderer: {
      code: (t) => codeWindow(t.view),
      heading({ tokens, depth }) {
        const inner = this.parser.parseInline(tokens), text = plain(inner), level = Math.max(2, depth);
        let id = slugify(text);
        for (let i = 2; used.has(id); i++) id = `${slugify(text)}-${i}`;
        used.add(id);
        if (level < 4) toc.push({ id, text, level });
        return `<h${level} id="${id}"><a class="anchor" href="#${id}" aria-hidden="true" tabindex="-1">${icon("link")}</a>${inner}</h${level}>`;
      },
      image: ({ view, text }) => img(view, { alt: text }),
      // Картинки окремим абзацом: одна стає ілюстрацією з підписом, кілька поруч стають галереєю
      paragraph({ tokens }) {
        const own = tokens.filter((t) => t.type !== "br" && !(t.type === "text" && !t.raw.trim()));
        if (!own.length || own.some((t) => t.type !== "image")) return `<p>${this.parser.parseInline(tokens)}</p>\n`;
        const figures = own.map(({ view, text, title }) => {
          const caption = title || (isCaption(text) ? text : "");
          return `<figure class="picture"><a class="zoom" href="${esc(view.full)}">${img(view, { alt: text })}</a>${caption ? `<figcaption>${esc(caption)}</figcaption>` : ""}</figure>`;
        });
        return figures.length > 1 ? `<div class="gallery">${figures.join("")}</div>` : figures[0];
      },
      link({ href, title, tokens }) {
        return `<a href="${esc(local(href))}"${title ? ` title="${esc(title)}"` : ""}>${this.parser.parseInline(tokens)}</a>`;
      },
      blockquote({ tokens }) {
        const inner = this.parser.parse(tokens);
        const kind = inner.match(/^<p>\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/);
        return kind
          ? `<div class="alert ${kind[1].toLowerCase()}"><p class="alert-title">${icon(ALERT_ICONS[kind[1]])}${ALERTS[kind[1]]}</p><p>${inner.slice(kind[0].length)}</div>`
          : `<blockquote>${inner}</blockquote>`;
      }
    }
  });

  let title = extraTitle;
  const h1 = body.match(/^\s*#[ \t]+(.+?)[ \t]*#*[ \t]*(?:\n|$)/);
  const firstLine = body.match(/^\s*([\p{L}\d«"][^\n]{0,99})\n\s*\n/u);
  if (h1) {
    title ||= plain(await md.parseInline(h1[1]));
    body = body.slice(h1[0].length);
  } else if (!title && firstLine && !/[.,;:]$/.test(firstLine[1])) {
    title = plain(await md.parseInline(firstLine[1]));
    body = body.slice(firstLine[0].length);
  }
  const html = (await md.parse(body)).replace(/<table>/g, '<div class="table"><table>').replace(/<\/table>/g, "</table></div>");
  return { title, html, toc, codes, image };
}

function postSlug(name) {
  const dated = name.match(/^(\d{4}-\d{2}-\d{2})[-_ ]+(.+)$/);
  return { slug: slugify(dated?.[2] ?? name), date: dated?.[1] };
}

export async function loadFolder(folder, { base, tags, images, drafts = false, now = new Date() }) {
  const items = [];
  for (const file of readdirSync(folder).filter((f) => /^[^_.].*\.(md|txt)$/i.test(f))) {
    const path = join(folder, file), name = file.replace(/\.[^.]+$/, "");
    const { meta, body } = frontmatter(readFileSync(path, "utf8"));
    const { slug, date } = postSlug(name);
    const given = kyivDate(meta.date || date);
    if (meta.date && isNaN(given)) throw new Error(`${path}: незрозуміла дата «${meta.date}». Пишіть так: 2026-12-25 або 2026-12-25 09:00`);
    const status = meta.draft === "true" ? "Чернетка" : given > now ? "Заплановано" : "";
    if (status) console.log(`${status}: ${path}${status === "Заплановано" ? `, вийде ${given.toLocaleString("uk-UA", { timeZone: "Europe/Kyiv", dateStyle: "long", timeStyle: "short" })}` : ""}`);
    if (status && !drafts) continue;
    const page = await render(/\.txt$/i.test(file) ? textToMarkdown(body) : body, { base, images, source: file }, meta.title);
    // Обкладинка: з налаштувань файлу або картинка з такою самою назвою
    const cover = meta.image
      ? await images?.get(meta.image, file) ?? { src: meta.image, full: meta.image, og: meta.image }
      : await images?.cover(name);
    const title = page.title || name;
    const text = plain(page.html.replace(/<figure[\s\S]*?<\/figure>/g, " ").replace(/<\/(?:h\d|p|li|t[dh])>/g, " "));
    const intro = plain(page.html.match(/<p>([\s\S]*?)<\/p>/)?.[1] ?? "");
    const dates = fileDates(path);
    if (!isNaN(given)) dates.date = given;
    if (dates.updated < dates.date) dates.updated = dates.date;
    items.push({
      ...page, ...dates, title, slug: meta.slug ? slugify(meta.slug) : slug,
      source: posix.join(folder, file),
      icon: meta.icon || "file",
      // menu: false ховає сторінку, інший текст стає коротшою назвою в меню
      menu: meta.menu === "false" ? "" : meta.menu || title,
      contact: meta.contact,
      layout: meta.layout,
      panel: meta.panel,
      status,
      lead: meta.description ?? "",
      description: clip(meta.description || intro || title, 160),
      cover,
      image: cover ?? page.image,
      tags: findTags(meta, title, text, tags),
      ...readingStats(text, page.codes, page.html)
    });
  }
  const seen = new Map();
  for (const p of items) {
    if (seen.has(p.slug)) throw new Error(`Однакова адреса «${p.slug}» у файлів ${seen.get(p.slug)} та ${p.source}. Перейменуйте один із них.`);
    seen.set(p.slug, p.source);
  }
  return items.sort((a, b) => b.date - a.date || a.title.localeCompare(b.title, "uk"));
}
