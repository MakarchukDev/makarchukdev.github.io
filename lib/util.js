const MAP = {
  а: "a", б: "b", в: "v", г: "h", ґ: "g", д: "d", е: "e", є: "ie", ж: "zh", з: "z", и: "y", і: "i", ї: "i", й: "i",
  к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch",
  ш: "sh", щ: "shch", ь: "", ю: "iu", я: "ia", ы: "y", э: "e", ё: "e", ъ: "", "'": "", "’": ""
};

/** «Моя стаття» → "moia-stattia" */
export const slugify = (s) => s.normalize("NFC").toLowerCase()
  .replace(/[а-яґєіїё'’]/g, (c) => MAP[c] ?? "")
  .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "post";

const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ENTITIES[c]);

/** HTML → звичайний текст */
export const plain = (html) => html.replace(/<[^>]+>/g, "")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&")
  .replace(/\s+/g, " ").trim();

export const clip = (s, max) => s.length <= max ? s : `${s.slice(0, max - 1).replace(/\s+\S*$/, "").replace(/[,;:.]$/, "")}…`;

/**
 * Додає мітку до посилань на Telegram-бота: t.me/Bot?start=сторінка_місце.
 * Бот отримає її як «/start сторінка_місце». Telegram дозволяє до 64 символів A-Z a-z 0-9 _ -,
 * тому сторінка обрізається: скрипт на сайті ще додасть джерело переходу.
 */
export const tagBotLinks = (html, page, place) => html.replace(
  /href="(https:\/\/t\.me\/\w+bot)"/gi,
  (_, link) => `href="${link}?start=${page.slice(0, 38).replace(/-$/, "")}_${place}" data-bot`);

/** Адреса сайту, завжди зі слешем у кінці */
export function siteUrl(config, env = process.env) {
  const [owner, repo] = config.repo.split("/");
  const host = `${owner.toLowerCase()}.github.io`;
  const auto = repo.toLowerCase() === host ? `https://${host}/` : `https://${host}/${repo}/`;
  return (env.SITE_URL || config.url || auto).replace(/\/*$/, "/");
}
