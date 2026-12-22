import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { analyticsSettings, statsUrl, verificationTags } from "../lib/analytics.js";
import { lostGraph } from "../lib/lost.js";
import { fit, wrap } from "../lib/card.js";
import { frontmatter, loadFolder, readingStats } from "../lib/content.js";
import sharp from "sharp";
import { parseServices } from "../lib/services.js";
import { createImages } from "../lib/images.js";
import { kyivDate, siteUrl, slugify, tagBotLinks } from "../lib/util.js";

sharp.cache(false); // інакше Windows не дає видалити тимчасові файли
const dir = mkdtempSync(join(tmpdir(), "blog-"));
after(() => rmSync(dir, { recursive: true, force: true }));
let n = 0;
async function load(files) {
  const folder = join(dir, String(++n));
  mkdirSync(folder);
  for (const [name, text] of Object.entries(files)) writeFileSync(join(folder, name), text);
  return loadFolder(folder, { base: "/blog/", tags: ["PHP", "Git", "GitHub"] });
}

test("файл без жодних налаштувань", async () => {
  const [p] = await load({ "Моя стаття.md": "# Привіт, PHP\n\nПерший **абзац**.\n\n## Розділ\n\n```php a.php\necho 1 < 2;\n```\n" });
  assert.equal(p.slug, "moia-stattia");
  assert.equal(p.title, "Привіт, PHP");
  assert.equal(p.description, "Перший абзац.");
  assert.deepEqual(p.tags, ["PHP"]);
  assert.deepEqual(p.toc, [{ id: "rozdil", text: "Розділ", level: 2 }]);
  assert.match(p.html, /class="file"><svg[^>]*>.*?<\/svg>a\.php</);
  assert.doesNotMatch(p.html, /<h1/);
});

test("звичайний txt отримує заголовки", async () => {
  const [p] = await load({ "note.txt": "Назва статті\n\nТекст абзацу.\n\nПідзаголовок\n\nЩе текст." });
  assert.equal(p.title, "Назва статті");
  assert.match(p.html, /<h2 id="pidzaholovok">/);
});

test("налаштування у файлі мають перевагу", async () => {
  const [p] = await load({ "2025-03-01-a.md": "---\ntitle: \"Своя: назва\"\ntags: [Один, Два]\ndescription: Опис\n---\nТекст" });
  assert.equal(p.title, "Своя: назва");
  assert.deepEqual(p.tags, ["Один", "Два"]);
  assert.equal(p.date.toLocaleDateString("sv", { timeZone: "Europe/Kyiv" }), "2025-03-01");
  assert.equal(p.slug, "a");
});

test("посилання та картинки ведуть на адреси сайту", async () => {
  const [p] = await load({ "a.md": "# A\n\n[б](Інша.md#x) ![k](images/k.png) [g](https://g.co) [t](#t)" });
  assert.match(p.html, /href="\/blog\/posts\/insha\/#x"/);
  assert.match(p.html, /src="\/blog\/posts\/images\/k\.png"/);
  assert.match(p.html, /href="https:\/\/g\.co"/);
  assert.match(p.html, /href="#t"/);
});

test("чернетки не публікуються, однакові адреси дають зрозумілу помилку", async () => {
  assert.equal((await load({ "_a.md": "# A", "b.md": "---\ndraft: true\n---\n# B" })).length, 0);
  await assert.rejects(load({ "a.md": "# A", "2025-01-01-a.md": "# A" }), /Однакова адреса/);
});

test("Git не плутається з GitHub", async () => {
  const [p] = await load({ "a.md": "# GitHub Pages\n\nТекст" });
  assert.deepEqual(p.tags, ["GitHub"]);
});

test("дрібниці", () => {
  assert.equal(slugify("Щось про Їжу 2.0!"), "shchos-pro-izhu-2-0");
  assert.deepEqual(frontmatter("\uFEFF---\r\na: 1\r\n---\r\nx"), { meta: { a: "1" }, body: "x" });
  assert.equal(siteUrl({ repo: "Me/Blog" }, {}), "https://me.github.io/Blog/");
  assert.equal(siteUrl({ repo: "Me/me.github.io" }, {}), "https://me.github.io/");
  assert.equal(siteUrl({ repo: "a/b", url: "https://x.ua" }, {}), "https://x.ua/");
});

test("картинки: стиснення, підпис, галерея, обкладинка", async () => {
  const folder = join(dir, "pics"), out = join(dir, "out");
  mkdirSync(join(folder, "images"), { recursive: true });
  const photo = (w, h, name) => sharp({ create: { width: w, height: h, channels: 3, background: "#2da44e" } }).withExif({ IFD0: { Copyright: "secret" } }).jpeg().toFile(join(folder, "images", name));
  await Promise.all([photo(3000, 2000, "Моє фото.jpg"), photo(300, 200, "a.jpg")]);
  writeFileSync(join(folder, "a.md"), "# A\n\n![Гарний вид](моє фото.jpg)\n\n![](a.jpg)\n![[a.jpg]]\n\n`![x](y z.png)` ![немає](nope.png)");
  const [p] = await loadFolder(folder, { base: "/blog/", tags: [], images: createImages({ folder, out, base: "/blog/" }) });

  assert.match(p.html, /<figcaption>Гарний вид<\/figcaption>/);
  assert.match(p.html, /width="1600" height="1067"/);
  assert.match(p.html, /class="gallery"/);
  assert.equal(p.html.match(/class="picture"/g).length, 3);
  assert.match(p.html, /<code>!\[x\]\(y z\.png\)<\/code>/);
  assert.match(p.cover.src, /^\/blog\/images\/a-[0-9a-f]{8}-300\.webp$/);
  const files = readdirSync(join(out, "images"));
  assert.ok(files.length >= 6);
  for (const f of files) assert.equal((await sharp(join(out, "images", f)).metadata()).exif, undefined);
});

test("час читання враховує текст, код і картинки", () => {
  const text = "слово ".repeat(360), code = [{ text: "a\n\n".repeat(20) }];
  assert.deepEqual(readingStats(text, [], ""), { words: 360, minutes: 2 });
  assert.equal(readingStats(text, code, "").minutes, 3);
  assert.equal(readingStats("", [], "").minutes, 1);
});

test("мітки для Telegram-бота", () => {
  const link = (url) => `<a href="${url}">x</a>`;
  assert.match(tagBotLinks(link("https://t.me/MyBot"), "a", "text"), /href="https:\/\/t\.me\/MyBot\?start=a_text" data-bot/);
  for (const url of ["https://t.me/person", "https://t.me/MyBot?start=own"]) assert.equal(tagBotLinks(link(url), "a", "text"), link(url));
  const mark = tagBotLinks(link("https://t.me/MyBot"), "very-long-".repeat(9), "footer").match(/start=([\w-]+)"/)[1];
  assert.ok(`${mark}_${"s".repeat(16)}`.length <= 64);
});

test("номери аналітики перевіряються", () => {
  assert.equal(analyticsSettings({ gtm: "", ga4: " ", consent: true }), null);
  assert.deepEqual(analyticsSettings({ ga4: " G-ABC123 ", consent: false }), { client: { ga4: "G-ABC123", consent: false }, services: ["Google Analytics"] });
  for (const bad of [{ ga4: "UA-1" }, { gtm: "</script>" }, { metaPixel: "pixel" }, { googleAds: "AW-1/label" }, { googleAdsLabel: "abc" }]) {
    assert.throws(() => analyticsSettings(bad), /site\.config\.js/);
  }
});

test("коди підтвердження: сам код або весь тег", () => {
  const want = '<meta name="google-site-verification" content="abc">';
  assert.equal(verificationTags({ google: "abc", bing: "" }), want);
  assert.equal(verificationTags({ google: want }), want);
});

test("графік 404: 38 стовпчиків по 7 і однаковий щоразу", () => {
  assert.equal(lostGraph().match(/<i /g).length, 38 * 7);
  assert.equal(lostGraph(), lostGraph());
});

test("дати за київським часом, взимку і влітку", () => {
  assert.equal(kyivDate("2026-12-25 09:00").toISOString(), "2026-12-25T07:00:00.000Z");
  assert.equal(kyivDate("2026-07-01").toISOString(), "2026-06-30T21:00:00.000Z");
  assert.ok(isNaN(kyivDate("скоро")));
  assert.ok(isNaN(kyivDate(undefined)));
});

test("заплановані статті й чернетки не публікуються завчасно", async () => {
  const folder = join(dir, "later");
  mkdirSync(folder);
  writeFileSync(join(folder, "a.md"), "---\ndate: 2030-01-01 10:00\n---\n# Потім");
  writeFileSync(join(folder, "b.md"), "---\ndraft: true\n---\n# Чернетка");
  writeFileSync(join(folder, "2030-02-01-c.md"), "# Дата в назві");
  const slugs = async (options) => (await loadFolder(folder, { base: "/", tags: [], ...options })).map((p) => p.slug).sort();
  assert.deepEqual(await slugs({ now: new Date("2030-01-01T07:59:00Z") }), []);
  assert.deepEqual(await slugs({ now: new Date("2030-01-01T08:01:00Z") }), ["a"]);
  assert.deepEqual(await slugs({ drafts: true, now: new Date("2029-01-01") }), ["a", "b", "c"]);
  writeFileSync(join(folder, "d.md"), "---\ndate: завтра\n---\n# Погана дата");
  await assert.rejects(slugs({}), /незрозуміла дата/);
});

test("заголовок на картинці вміщається", () => {
  assert.deepEqual(wrap("один два три", 8), ["один", "два три"]);
  for (const title of ["SEO", "LiqPay у PHP: як працює підпис платежу", "Дуже довгий заголовок ".repeat(6)]) {
    const { size, lines } = fit(title);
    assert.ok(size >= 32 && lines.length * size * 1.3 <= 340, title.slice(0, 20));
  }
});

test("сторінка послуг складається зі звичайного Markdown", async () => {
  const folder = join(dir, "services");
  mkdirSync(folder);
  writeFileSync(join(folder, "s.md"), "---\ntitle: Довга назва\nmenu: Послуги\nlayout: services\n---\nВступ\n\n## Група\n\nПро групу\n\n### Боти\n\n<!-- icon: server; id: bots -->\n\nОпис\n\n- Раз\n\n`A` `B`\n\n## Кроки\n\n1. Один\n");
  const [p] = await loadFolder(folder, { base: "/", tags: [] });
  const { lead, groups } = parseServices(p.html);
  assert.equal(p.menu, "Послуги");
  assert.match(lead, /Вступ/);
  assert.equal(groups.length, 2);
  const [bots] = groups[0].items;
  assert.deepEqual([bots.name, bots.id, bots.icon, bots.description], ["Боти", "bots", "server", "Опис"]);
  assert.match(bots.html, /class="checks"[\s\S]*class="stack"/);
  assert.doesNotMatch(bots.html, /<!--/);
  assert.match(groups[1].body, /<ol>/);
});

test("адреса статистики перевіряється", () => {
  assert.equal(statsUrl(""), "");
  assert.equal(statsUrl(" https://blog-bot.me.workers.dev/ "), "https://blog-bot.me.workers.dev");
  assert.throws(() => statsUrl('https://x"onload='), /site\.config\.js/);
});
