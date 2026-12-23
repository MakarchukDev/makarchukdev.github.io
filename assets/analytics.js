// Аналітика й реклама. Файл підключається, лише якщо в site.config.js є хоч один номер.
const tag = document.querySelector("#analytics");
const cfg = JSON.parse(tag.textContent);
const KEY = "consent";
const read = () => { try { return localStorage[KEY]; } catch { return undefined; } };
const write = (v) => { try { localStorage[KEY] = v; } catch { /* приватний режим */ } };

const load = (src) => {
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  document.head.append(s);
};

window.dataLayer ||= [];
function gtag() { window.dataLayer.push(arguments); }
let started = false;

function start() {
  if (started) return;
  started = true;

  // Google Consent Mode v2: ці сигнали мають бути раніше за теги Google
  if (cfg.consent) {
    const state = (value) => ({ ad_storage: value, ad_user_data: value, ad_personalization: value, analytics_storage: value });
    gtag("consent", "default", state("denied"));
    gtag("consent", "update", state("granted"));
  }

  if (cfg.gtm) {
    dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    load(`https://www.googletagmanager.com/gtm.js?id=${cfg.gtm}`);
  }

  const google = [cfg.ga4, cfg.googleAds].filter(Boolean);
  if (google.length) {
    window.gtag = gtag;
    gtag("js", new Date());
    google.forEach((id) => gtag("config", id));
    load(`https://www.googletagmanager.com/gtag/js?id=${google[0]}`);
  }

  if (cfg.metaPixel) {
    const fbq = window.fbq = function () { fbq.callMethod ? fbq.callMethod.apply(fbq, arguments) : fbq.queue.push(arguments); };
    window._fbq ||= fbq;
    Object.assign(fbq, { push: fbq, loaded: true, version: "2.0", queue: [] });
    load("https://connect.facebook.net/en_US/fbevents.js");
    fbq("init", cfg.metaPixel);
    fbq("track", "PageView");
  }

  if (cfg.tiktok) {
    const src = "https://analytics.tiktok.com/i18n/pixel/events.js";
    const ttq = window.ttq = [];
    window.TiktokAnalyticsObject = "ttq";
    ttq.methods = ["page", "track", "identify", "instances", "debug", "on", "off", "once", "ready", "alias", "group", "enableCookie", "disableCookie", "holdConsent", "revokeConsent", "grantConsent"];
    ttq.setAndDefer = (target, method) => { target[method] = (...args) => { target.push([method, ...args]); }; };
    ttq.methods.forEach((m) => ttq.setAndDefer(ttq, m));
    ttq.instance = (id) => { const list = ttq._i[id] ?? []; ttq.methods.forEach((m) => ttq.setAndDefer(list, m)); return list; };
    ttq._i = { [cfg.tiktok]: Object.assign([], { _u: src }) };
    ttq._t = { [cfg.tiktok]: Date.now() };
    ttq._o = { [cfg.tiktok]: {} };
    load(`${src}?sdkid=${cfg.tiktok}&lib=ttq`);
    ttq.page();
  }

  if (cfg.clarity) {
    window.clarity ||= function () { (window.clarity.q ||= []).push(arguments); };
    load(`https://www.clarity.ms/tag/${cfg.clarity}`);
  }
}

/* ---------- Події ---------- */
const botLinks = [...document.querySelectorAll("a[data-bot]")];
// Нова вкладка: сторінка лишається відкритою, і подія встигає надіслатися
for (const a of botLinks) a.target = "_blank";

document.addEventListener("click", ({ target }) => {
  if (!started) return;

  // Конверсія: перехід у Telegram-бота
  const bot = target.closest("a[data-bot]");
  if (bot) {
    const page = location.pathname;
    dataLayer.push({ event: "telegram_click", link_page: page });
    if (cfg.ga4) gtag("event", "generate_lead", { send_to: cfg.ga4, method: "telegram", link_page: page });
    if (cfg.googleAdsLabel) gtag("event", "conversion", { send_to: `${cfg.googleAds}/${cfg.googleAdsLabel}` });
    window.fbq?.("track", "Contact", { content_name: page });
    window.ttq?.track("Contact", { content_name: page });
    window.clarity?.("event", "telegram_click");
  }

  if (target.closest(".copy")) {
    dataLayer.push({ event: "copy_code" });
    if (cfg.ga4) gtag("event", "copy_code", { send_to: cfg.ga4 });
  }
});

/* ---------- Згода на cookie ---------- */
function clearCookies() {
  for (const pair of document.cookie.split(";")) {
    const name = pair.split("=")[0].trim();
    if (!/^(_ga|_gid|_gcl|_fbp|_fbc|_ttp|_tt_|_clck|_clsk)/.test(name)) continue;
    for (const domain of ["", `;domain=${location.hostname}`, `;domain=.${location.hostname}`]) {
      document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/${domain}`;
    }
  }
}

function ask() {
  if (document.querySelector(".consent")) return;
  const box = document.createElement("section");
  box.className = "consent";
  box.setAttribute("aria-label", "Згода на cookie");
  box.innerHTML = `<p>Можна використовувати cookie для статистики й реклами? Без них сайт працює так само. <a href="${tag.dataset.privacy}">Докладніше</a></p><div><button class="btn plain" type="button" value="no">Відмовляюсь</button><button class="btn" type="button" value="yes">Погоджуюсь</button></div>`;
  box.addEventListener("click", ({ target: { value } }) => {
    if (value !== "yes" && value !== "no") return;
    write(value);
    box.remove();
    if (value === "yes") return start();
    clearCookies();
    if (started) location.reload(); // вже завантажені сервіси зупиняє лише перезавантаження
  });
  document.body.append(box);
}

/** Країну називає Cloudflare за IP-адресою. Якщо дізнатися не вдалося, питаємо згоду про всяк випадок */
async function needsConsent() {
  if (cfg.consent === true) return true;
  let country;
  try {
    country = sessionStorage.country;
    if (!country) {
      const res = await fetch("https://www.cloudflare.com/cdn-cgi/trace", { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(4000) });
      country = (await res.text()).match(/^loc=([A-Z]{2})$/m)?.[1];
      if (country) sessionStorage.country = country;
    }
  } catch { /* немає зв'язку або сховища */ }
  return !country || country === "XX" || cfg.consent.includes(country);
}

if (!cfg.consent || read() === "yes") start();
if (cfg.consent) {
  needsConsent().then((needed) => {
    // Кнопка «Cookie» внизу потрібна лише там, де питаємо згоду
    const again = document.querySelector("#consent");
    if (needed && again) { again.onclick = ask; again.hidden = false; }
    if (read()) return;
    needed ? ask() : start();
  });
}
