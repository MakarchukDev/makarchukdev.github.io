import { esc } from "./util.js";

const IDS = {
  gtm: { name: "Google Tag Manager", format: /^GTM-[A-Z0-9]+$/, example: "GTM-ABC1234" },
  ga4: { name: "Google Analytics", format: /^G-[A-Z0-9]+$/, example: "G-ABC123DEF4" },
  googleAds: { name: "Google Ads", format: /^AW-\d+$/, example: "AW-123456789" },
  metaPixel: { name: "Meta Pixel (Facebook, Instagram)", format: /^\d{10,20}$/, example: "123456789012345" },
  tiktok: { name: "TikTok Pixel", format: /^[A-Z0-9]{15,25}$/, example: "C4ABCDEFGHIJ1234567" },
  clarity: { name: "Microsoft Clarity", format: /^[a-z0-9]{6,20}$/, example: "abcd1234ef" }
};
const LABEL = /^[\w-]+$/;

const META = { google: "google-site-verification", bing: "msvalidate.01", facebook: "facebook-domain-verification" };

/** Перевіряє номери з site.config.js. Повертає null, якщо жоден сервіс не ввімкнено */
export function analyticsSettings(raw = {}) {
  const settings = {}, services = [];
  for (const [key, { name, format, example }] of Object.entries(IDS)) {
    const id = String(raw[key] ?? "").trim();
    if (!id) continue;
    if (!format.test(id)) throw new Error(`site.config.js: ${name} (${key}) має виглядати як ${example}, а зараз «${id}»`);
    settings[key] = id;
    services.push(name);
  }
  const label = String(raw.googleAdsLabel ?? "").trim();
  if (label) {
    if (!settings.googleAds) throw new Error("site.config.js: для googleAdsLabel потрібен ще номер googleAds");
    if (!LABEL.test(label)) throw new Error(`site.config.js: googleAdsLabel має містити лише мітку конверсії, а зараз «${label}»`);
    settings.googleAdsLabel = label;
  }
  if (!services.length) return null;
  return { client: { ...settings, consent: raw.consent !== false }, services };
}

/** Адреса бота, який рахує перегляди */
export function statsUrl(raw) {
  const text = String(raw ?? "").trim().replace(/\/+$/, "");
  if (text && !/^(https:\/\/[\w.-]+|http:\/\/localhost:\d+)$/.test(text)) throw new Error(`site.config.js: stats має виглядати як https://blog-bot.name.workers.dev, а зараз «${text}»`);
  return text;
}

/** Коди підтвердження сайту. Можна вставити і сам код, і весь тег <meta> */
export const verificationTags = (codes = {}) => Object.entries(META)
  .map(([key, name]) => [name, String(codes[key] ?? "").trim()])
  .filter(([, value]) => value)
  .map(([name, value]) => `<meta name="${name}" content="${esc(value.match(/content=["']([^"']+)/)?.[1] ?? value)}">`)
  .join("\n");
