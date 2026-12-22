const html = document.documentElement;
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const save = (k, v) => { try { localStorage[k] = v; } catch { /* приватний режим */ } };

// Вимкнено, якщо в системі людини вибрано менше анімації
const motion = html.classList.contains("typing");

/* ---------- Свіжа версія ----------
   GitHub дозволяє браузеру тримати сторінку 10 хвилин. Якщо сайт за цей час оновився, перечитуємо її один раз. */
const buildUrl = new URL("build.txt", document.currentScript.src);
async function refresh() {
  try {
    const res = await fetch(`${buildUrl}?${Date.now()}`, { cache: "no-store" });
    const build = (await res.text()).trim(), key = `fresh:${location.pathname}`;
    if (!res.ok || build === html.dataset.build || sessionStorage[key] === build || $("#search")?.value) return;
    sessionStorage[key] = build;
    await fetch(location.href, { cache: "reload" });
    location.reload();
  } catch { /* немає мережі або приватний режим */ }
}
refresh();
addEventListener("pageshow", (e) => { if (e.persisted) refresh(); });

/* ---------- Друкарська машинка ----------
   Весь текст уже на сторінці. Невидимою робиться лише частина після курсора,
   тому нічого не стрибає, а пошук і копіювання працюють одразу. */
const veil = globalThis.CSS?.highlights && new Highlight();
if (veil) CSS.highlights.set("veil", veil);

class Typist {
  /** scroller: вікно, яке прокручується слідом за курсором */
  constructor(root, scroller) {
    this.root = root;
    this.scroller = scroller;
    this.nodes = [];
    this.length = 0;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n; (n = walker.nextNode());) { this.nodes.push([n, this.length]); this.length += n.length; }
    this.text = this.nodes.map(([n]) => n.data).join("");
    this.range = new Range();
    this.caret = document.createElement("span");
    this.caret.className = "caret";
  }

  /** Показує перші n символів */
  show(n) {
    while (this.i < this.nodes.length - 1 && n >= this.nodes[this.i + 1][1]) this.i++;
    const [node, start] = this.nodes[this.i];
    const offset = Math.min(n - start, node.length);
    this.range.setStart(node, offset);
    const at = new Range();
    at.setStart(node, Math.max(0, offset - 1));
    at.setEnd(node, offset);
    const r = at.getClientRects()[0];
    if (!r || node.data === "\n") return;
    const box = this.root.getBoundingClientRect();
    this.caret.style.cssText = `height:${r.height}px;transform:translate(${r.right - box.left}px,${r.top - box.top}px)`;
    const s = this.scroller;
    if (!s) return;
    const x = r.right - box.left, y = r.bottom - box.top;
    s.scrollLeft = x > s.clientWidth - 24 ? x - s.clientWidth + 48 : 0;
    s.scrollTop = Math.max(0, y - s.clientHeight + 48);
  }

  hide() {
    this.stop();
    const [last] = this.nodes.at(-1);
    this.i = 0;
    this.range.setStart(this.nodes[0][0], 0);
    this.range.setEnd(last, last.length);
    veil.add(this.range);
  }

  /** speed: мс на символ. Повертає true, якщо дописано до кінця */
  type(speed) {
    this.hide();
    this.root.append(this.caret);
    const id = this.id;
    return new Promise((done) => {
      let n = 0, next = 0;
      const frame = (now) => {
        if (id !== this.id) return done(false);
        next ||= now;
        while (next <= now && n < this.length) {
          const ch = this.text[n++];
          while (ch === " " && this.text[n] === " ") n++; // відступи одразу
          next += speed * (ch === "\n" ? 4 : 0.5 + Math.random());
        }
        this.show(n);
        if (n < this.length) return requestAnimationFrame(frame);
        veil.delete(this.range);
        this.caret.classList.add("idle");
        setTimeout(() => id === this.id && this.caret.remove(), 2500);
        done(true);
      };
      requestAnimationFrame(frame);
    });
  }

  stop() {
    this.id = Symbol();
    veil?.delete(this.range);
    this.caret.classList.remove("idle");
    this.caret.remove();
  }
}

const typists = [];
const typist = (el, scroller) => { const t = new Typist(el, scroller); typists.push(t); return t; };
const pace = (t, normal, max) => Math.min(normal, max / t.length);

/* ---------- Головне вікно: файли друкуються по черзі ---------- */
const demo = $("#demo");
let playDemo = () => {};
if (demo) {
  const tabs = $$(".tabs button", demo), panes = $$(".pane", demo);
  const files = panes.map((p) => typist($("code", p), $(".shiki", p)));
  let run;
  playDemo = async (start = 0) => {
    const id = run = Symbol();
    for (let i = start; ; i = (i + 1) % files.length) {
      files.forEach((f) => f.stop());
      tabs.forEach((t, j) => t.setAttribute("aria-pressed", i === j));
      panes.forEach((p, j) => p.classList.toggle("on", i === j));
      if (!motion || !(await files[i].type(30))) return;
      await new Promise((r) => setTimeout(r, 4500));
      if (id !== run) return;
    }
  };
  tabs.forEach((t, i) => { t.onclick = () => playDemo(i); });
}

/* ---------- Заголовок сторінки та код на першому екрані послуг. Код у статтях не друкується ---------- */
if (motion) {
  const title = $("[data-type]"), code = $(".offer .shiki code");
  if (title) { const t = typist(title); t.type(pace(t, 40, 1600)); }
  if (code) { const t = typist(code); t.type(pace(t, 22, 3500)); }
}
playDemo();
html.classList.remove("typing");
addEventListener("beforeprint", () => typists.forEach((t) => t.stop()));

/* ---------- Кнопки ---------- */
const themeBtn = $("#theme");
const sync = () => themeBtn.setAttribute("aria-pressed", html.dataset.theme === "dark");
themeBtn.onclick = () => {
  // Спершу зберігаємо: перехід виконує swap пізніше, а не одразу
  const theme = html.dataset.theme === "dark" ? "light" : "dark";
  const swap = () => { html.dataset.theme = theme; sync(); };
  save("theme", theme);
  if (motion && document.startViewTransition) document.startViewTransition(swap); else swap();
};
sync();

document.addEventListener("click", async ({ target }) => {
  const button = target.closest(".copy");
  if (!button) return;
  const label = $("span", button);
  try {
    await navigator.clipboard.writeText($("code", button.closest(".window")).textContent);
    button.classList.add("done");
    label.textContent = "Скопійовано";
  } catch { label.textContent = "Не вдалося"; }
  clearTimeout(button.timer);
  button.timer = setTimeout(() => { button.classList.remove("done"); label.textContent = "Копіювати"; }, 1800);
});

/* ---------- Збільшення картинок. Без скрипта посилання просто відкриє файл ---------- */
let viewer;
document.addEventListener("click", (e) => {
  const link = e.target.closest(".zoom");
  if (!link || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  if (!viewer) {
    viewer = document.createElement("dialog");
    viewer.className = "viewer";
    viewer.setAttribute("aria-label", "Перегляд картинки");
    viewer.innerHTML = '<img alt=""><p></p><button type="button" aria-label="Закрити"><svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><path d="m3 3 10 10M13 3 3 13" stroke="currentColor" stroke-width="1.8"/></svg></button>';
    viewer.onclick = () => viewer.close();
    document.body.append(viewer);
  }
  const image = $("img", viewer);
  image.src = link.href;
  image.alt = $("img", link).alt;
  $("p", viewer).textContent = $("figcaption", link.parentElement)?.textContent ?? "";
  viewer.showModal();
});

/* ---------- Звідки прийшла людина: додається в мітку бота (сторінка_місце_джерело) ---------- */
function visitSource() {
  const clean = (s) => s.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 16);
  const utm = clean(new URLSearchParams(location.search).get("utm_source") ?? "");
  let saved, host = "";
  try { saved = sessionStorage.source; } catch { /* приватний режим */ }
  if (!utm && saved) return saved;
  try { host = new URL(document.referrer).hostname; } catch { /* прямий перехід */ }
  if (host === location.hostname) host = "";
  const found = utm || clean(host.replace(/^(www|m|l|lm|out|away|com)\./, "").split(".")[0]) || "direct";
  try { sessionStorage.source = found; } catch { /* приватний режим */ }
  return found;
}
let fresh = 1; // нова вкладка = новий візит
try { fresh = sessionStorage.source ? 0 : 1; } catch { /* приватний режим */ }
const source = visitSource();
for (const a of $$("a[data-bot]")) a.href += `_${source}`;

/* ---------- Власна статистика: сторінка, місце, джерело. Без cookie і даних про людину ---------- */
const { stats, page: pageId } = document.body.dataset;
const count = new URLSearchParams(location.search).get("count");
if (count) save("count", count === "off" ? "off" : "on"); // ?count=off: власник не рахує себе
if (stats && !(() => { try { return localStorage.count === "off"; } catch { return false; } })()) {
  const send = (data) => navigator.sendBeacon?.(stats, JSON.stringify({ p: pageId, s: source, ...data }));
  send({ k: "view", v: fresh });
  document.addEventListener("click", ({ target }) => {
    const bot = target.closest("a[data-bot]");
    if (bot) send({ k: "click", l: (new URL(bot.href).searchParams.get("start") ?? "").split("_")[1] ?? "" });
    else if (target.closest(".copy")) send({ k: "copy" });
  });
}

/* ---------- Меню на телефоні ---------- */
const burger = $("#burger");
const menu = (open) => { burger.setAttribute("aria-expanded", open); };
burger.onclick = () => menu(burger.getAttribute("aria-expanded") !== "true");
document.addEventListener("click", (e) => { if (!e.target.closest(".top")) menu(false); });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && burger.getAttribute("aria-expanded") === "true") { menu(false); burger.focus(); }
});

/* ---------- Пошук ---------- */
const search = $("#search");
if (search) {
  const rows = $$("#posts li").map((li) => [li, $$("h3, p, .meta", li).map((e) => e.textContent).join(" ").toLowerCase()]);
  search.oninput = () => {
    const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
    let found = 0;
    for (const [li, text] of rows) { li.hidden = !words.every((w) => text.includes(w)); found += !li.hidden; }
    $("#empty").hidden = found > 0;
  };
}

/* ---------- Поточний розділ у змісті ---------- */
const toc = $$(".toc a");
if (toc.length) {
  const link = new Map(toc.map((a) => [a.hash.slice(1), a]));
  const spy = new IntersectionObserver((entries) => {
    const top = entries.find((e) => e.isIntersecting);
    if (top) toc.forEach((a) => a.classList.toggle("on", a === link.get(top.target.id)));
  }, { rootMargin: "-64px 0px -65% 0px" });
  for (const id of link.keys()) spy.observe(document.getElementById(id));
}

/* ---------- Панель Telegram унизу: з'являється після першого екрана, зникає біля кнопки в кінці ---------- */
const dock = $("#dock");
let dockClosed = false;
try { dockClosed = sessionStorage.dock === "closed"; } catch { /* приватний режим */ }
if (dock && !dockClosed) {
  const start = $(".offer .btn"), end = $(".contact");
  const past = new Map([[start, false], [end, false]]);
  const watch = new IntersectionObserver((entries) => {
    // Початок вважаємо пройденим, коли він вище екрана, кінець, щойно з'явився
    for (const e of entries) past.set(e.target, e.target === end ? e.isIntersecting || e.boundingClientRect.top < 0 : !e.isIntersecting && e.boundingClientRect.top < e.rootBounds.top + 80);
    const open = past.get(start) && !past.get(end);
    dock.classList.toggle("open", open);
    dock.inert = !open;
  }, { rootMargin: "-64px 0px 0px 0px" });
  for (const el of past.keys()) watch.observe(el);
  $("button", dock).onclick = () => {
    watch.disconnect();
    dock.classList.remove("open");
    dock.inert = true;
    try { sessionStorage.dock = "closed"; } catch { /* приватний режим */ }
  };
}

/* ---------- Прокрутка під шапкою ---------- */
const view = $(".view");
const inner = () => getComputedStyle(view).overflowY === "auto";

// Клавіші прокрутки мають працювати одразу, без кліку по сторінці
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey || !inner()) return;
  const on = document.activeElement;
  const keys = on === document.body ? /^(Arrow(Up|Down)|Page(Up|Down)|Home|End| )$/ : /^(Arrow(Up|Down)|Page(Up|Down)|Home|End)$/;
  if (keys.test(e.key) && (on === document.body || on.closest(".top"))) view.focus({ preventScroll: true });
});

// Після оновлення сторінки чи кнопки «Назад» повертаємось на те саме місце
const place = `scroll:${location.pathname}`;
addEventListener("pagehide", () => { try { sessionStorage[place] = view.scrollTop; } catch { /* приватний режим */ } });
if (inner() && /reload|back_forward/.test(performance.getEntriesByType("navigation")[0]?.type)) {
  try { view.scrollTo({ top: +sessionStorage[place] || 0, behavior: "instant" }); } catch { /* приватний режим */ }
}
