import { verificationTags } from "./analytics.js";
import { fileIcon, icon, linkIcon } from "./icons.js";
import { img } from "./images.js";
import { lostGraph } from "./lost.js";
import { parseServices } from "./services.js";
import { esc, plain, slugify, tagBotLinks } from "./util.js";

const day = new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Kyiv" });
const time = (d) => `<time datetime="${d.toISOString()}">${day.format(d)}</time>`;
const json = (data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
const rules = new Intl.PluralRules("uk");
const plural = (n, one, few, many) => `${n.toLocaleString("uk-UA")} ${{ one, few }[rules.select(n)] ?? many}`;

export function templates({ config, url, version, pages, analytics, stats, homeCard }) {
  const base = new URL(url).pathname;
  const abs = (path) => new URL(path, url).href;
  const person = { "@type": "Person", name: config.author, url, sameAs: Object.values(config.links) };
  const tagLink = (tag) => `<a class="tag" href="${base}tags/${slugify(tag)}/" style="--c:${config.tags[tag] ?? "var(--dim)"}">${esc(tag)}</a>`;

  // Ставиться до першого малювання: тема без блимання, місце під друк готове
  const boot = `(d=>{let s={};try{s=localStorage}catch{}d.dataset.theme=s.theme||(matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light");if(!matchMedia("(prefers-reduced-motion:reduce)").matches&&CSS.highlights)d.classList.add("typing")})(document.documentElement)`;

  function layout({ path, title, description, main, type = "website", image, head = "", data = [], index = true, after = "" }) {
    const full = path ? `${title} | ${config.name}` : `${config.title} | ${config.name}`;
    const nav = [["blog/", "Блог", "book"], ...pages.filter((p) => p.menu).map((p) => [`${p.slug}/`, p.menu, p.icon])]
      .map(([href, name, pic]) => `<a href="${base}${href}"${href === path ? ' aria-current="page"' : href === "blog/" && /^(posts|tags)\//.test(path) ? ' aria-current="true"' : ""}>${icon(pic)}${esc(name)}</a>`).join("");
    // posts/liqpay-php/ → liqpay-php, tags/seo/ → tag-seo
    const page = path.replace(/^posts\//, "").replace(/^tags\//, "tag-").replace(/\/$|\.html$/, "") || "home";
    return `<!DOCTYPE html>
<html lang="${config.lang}" data-build="__BUILD__">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(full)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="${index ? "index,follow,max-image-preview:large" : "noindex,follow"}">
${index ? `<link rel="canonical" href="${abs(path)}">` : ""}
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="${esc(config.name)}">
<meta property="og:locale" content="uk_UA">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${abs(path)}">
<meta property="og:image" content="${esc(abs(image || homeCard))}">
<meta name="twitter:card" content="summary_large_image">
${verificationTags(config.verification)}
<meta name="color-scheme" content="light dark">
${head}<script>${boot}</script>
<link rel="stylesheet" href="${base}style.css?v=${version}">
<script src="${base}app.js?v=${version}" defer></script>
${analytics ? `<script id="analytics" type="application/json" data-privacy="${base}privacy/">${JSON.stringify(analytics.client)}</script>\n<script type="module" src="${base}analytics.js?v=${version}"></script>` : ""}
<link rel="icon" href="${base}favicon.svg" type="image/svg+xml">
<link rel="alternate" type="application/rss+xml" title="${esc(config.name)}" href="${base}feed.xml">
<script type="speculationrules">{"prefetch":[{"where":{"href_matches":"${base}*"},"eagerness":"moderate"}]}</script>
${data.map((d) => json({ "@context": "https://schema.org", ...d })).join("\n")}
</head>
<body${stats ? ` data-stats="${esc(stats)}/hit" data-page="${page}"` : ""}>
<a class="skip" href="#main">До вмісту</a>
<header class="top"><div class="top-inner"><div class="wrap">
<a class="brand" href="${base}"><svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><rect width="32" height="32" rx="7" fill="currentColor"/><path d="m8 10 6 6-6 6M17 22h8" fill="none" stroke="var(--canvas)" stroke-width="3"/></svg>${esc(config.name)}</a>
<nav id="menu" aria-label="Меню">${nav}</nav>
<div class="tools"><button id="theme" type="button" aria-label="Темна тема" title="Світла або темна тема">${icon("sun")}${icon("moon")}</button><button id="burger" type="button" aria-label="Меню" aria-expanded="false" aria-controls="menu">${icon("three-bars")}${icon("x")}</button></div>
</div></div>${type === "article" ? '<div class="progress"></div>' : ""}</header>
<div class="view" tabindex="-1">
<main id="main">${tagBotLinks(main, page, "text")}</main>
<footer><div class="wrap">${tagBotLinks(Object.entries(config.links).filter(([, v]) => v).map(([k, v]) => `<a href="${esc(v)}" rel="me">${linkIcon(k)}${esc(k)}</a>`).join(""), page, "footer")}<a href="${base}feed.xml">${icon("rss")}RSS</a>${analytics || stats ? `<a href="${base}privacy/">${icon("shield-lock")}Приватність</a>${analytics?.client.consent ? `<button id="consent" type="button">${icon("gear")}Cookie</button>` : ""}` : ""}</div></footer>
</div>
${after}
</body>
</html>`.replace(/\n{2,}/g, "\n");
  }

  // Обкладинка картки: фото статті, а якщо його немає, початок найдовшого прикладу коду
  const peek = (p) => {
    if (p.image) return img(p.image, { sizes: "(max-width:640px) 100vw, 400px" });
    const code = p.codes.toSorted((a, b) => b.text.length - a.text.length)[0];
    if (!code) return `<span class="peek-icon">${icon("book")}</span>`;
    const lines = code.html.replace(/ tabindex="0"/, "").replace(/<\/code>[\s\S]*$/, "").split("\n").slice(0, 7).join("\n");
    return `<div class="bar"><span class="lights"></span><span class="file">${fileIcon(code.lang)}${esc(code.name)}</span></div>${lines}</code></pre>`;
  };
  const row = (p) => `<li><article><div class="peek" aria-hidden="true" data-nosnippet>${peek(p)}</div><h3><a href="${base}posts/${p.slug}/">${esc(p.title)}</a></h3><p>${esc(p.description)}</p><div class="meta">${badge(p)}${p.tags.map(tagLink).join("")}</div><div class="when"><span>${icon("calendar")}${time(p.date)}</span><span>${icon("clock")}${p.minutes} хв</span></div></article></li>`;
  const badge = (p) => p.status ? `<span class="badge">${icon("eye-closed")}${p.status}</span>` : "";
  const botButton = (page, place, text = config.contact?.button, cls = "btn") => config.contact?.url
    ? tagBotLinks(`<a class="${cls}" href="${esc(config.contact.url)}">${linkIcon("telegram")}${esc(text)}</a>`, page, place) : "";
  const contact = (text, page) => config.contact?.url ? `<aside class="contact"><p>${esc(text)}</p>${botButton(page, "button")}</aside>` : "";
  const crumbs = (...items) => ({ "@type": "BreadcrumbList", itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: abs(path) })) });

  const home = (posts) => {
    // Код для головного вікна береться з найновіших статей
    const demos = posts.flatMap((p) => {
      const code = p.codes.find((c) => { const n = c.text.split("\n").length; return n >= 3 && n <= 22; });
      return code ? [{ ...code, post: p }] : [];
    }).slice(0, 4);
    const demo = demos.length ? `<div class="window demo" id="demo">
<div class="bar"><span class="lights"></span><div class="tabs">${demos.map((d, i) => `<button type="button" aria-label="${esc(d.name)}" aria-pressed="${!i}">${fileIcon(d.lang)}<span>${esc(d.name)}</span></button>`).join("")}</div></div>
<div class="panes">${demos.map((d, i) => `<div class="pane${i ? "" : " on"}">${d.html}<a class="status" href="${base}posts/${d.post.slug}/">${icon("book")}<span>Відкрити статтю: ${esc(d.post.title)}</span></a></div>`).join("")}</div></div>` : "";
    const offer = pages.find((p) => p.layout === "services");
    const groups = offer ? parseServices(offer.html).groups.filter((g) => g.items.length) : [];
    const to = (heading) => `${base}${offer.slug}/#${heading.match(/id="([^"]*)/)[1]}`;
    const folder = (g) => `<li><span class="repo-icon">${icon("file-directory-fill")}</span><div><h3><a href="${to(g.title)}">${esc(plain(g.title))}</a></h3>${g.body}</div><div class="repo-files">${g.items.map((s) => `<a href="${to(s.heading)}">${icon(s.icon)}${esc(s.name)}</a>`).join("")}</div></li>`;
    return layout({
      path: "", title: config.title, description: config.description, image: homeCard,
      data: [{ "@type": "WebSite", name: config.name, description: config.description, url, inLanguage: config.lang, publisher: person }],
      main: `<section class="hero"><div class="wrap"><div><h1 data-type>${esc(config.title)}</h1><p>${esc(config.description)}</p><div class="actions">${botButton("home", "top")}<a class="btn btn-line" href="${base}blog/">${icon("book")}Читати блог</a></div></div>${demo}</div></section>
${groups.length ? `<section class="wrap block"><div class="head"><h2>Послуги</h2><a class="more" href="${base}${offer.slug}/">Докладніше про послуги${icon("chevron-right")}</a></div>
<ul class="repo">${groups.map(folder).join("")}</ul></section>` : ""}
<section class="wrap block"><div class="head"><h2>Останні статті</h2><a class="more" href="${base}blog/">Усі статті<span class="count">${posts.length}</span>${icon("chevron-right")}</a></div>
<ul class="cards">${posts.slice(0, 3).map(row).join("")}</ul></section>
<div class="wrap block">${contact(config.homeContact, "home")}</div>`
    });
  };

  const blog = (posts, tags) => layout({
    path: "blog/", title: config.blog.title, description: config.blog.description, image: homeCard,
    data: [
      { "@type": "Blog", name: config.blog.title, description: config.blog.description, url: abs("blog/"), inLanguage: config.lang, author: person },
      crumbs([config.name, ""], ["Блог", "blog/"])
    ],
    main: `<section class="band"><div class="wrap"><div class="head"><div><h1 data-type>${esc(config.blog.title)}</h1><p class="lead">${esc(config.blog.description)}</p></div><label class="search">${icon("search")}<input id="search" type="search" placeholder="Знайти статтю" aria-label="Знайти статтю"></label></div>
<div class="tags">${tags.map(tagLink).join("")}</div></div></section>
<section class="wrap list"><ul class="cards" id="posts">${posts.map(row).join("")}</ul><p id="empty" role="status" hidden>Нічого не знайдено. Спробуйте інше слово.</p></section>`
  });

  const post = (p, all) => {
    const path = `posts/${p.slug}/`;
    const related = all.filter((o) => o !== p)
      .map((o) => ({ o, same: o.tags.filter((t) => p.tags.includes(t)).length }))
      .sort((a, b) => b.same - a.same).slice(0, 3).map(({ o }) => o);
    const tocLinks = p.toc.map((h) => `<a class="l${h.level}" href="#${h.id}">${esc(h.text)}</a>`).join("");
    const toc = p.toc.length > 2 ? `<nav class="toc" aria-label="Зміст"><p>${icon("list-unordered")}Зміст</p>${tocLinks}</nav>` : "";
    const tocMobile = toc && `<details class="toc-mobile"><summary>${icon("list-unordered")}Зміст${icon("chevron-down")}</summary>${tocLinks}</details>`;
    const changed = day.format(p.updated) !== day.format(p.date);
    return layout({
      path, title: p.title, description: p.description, type: "article", image: p.og,
      head: `<meta property="article:published_time" content="${p.date.toISOString()}">\n<meta property="article:modified_time" content="${p.updated.toISOString()}">\n${p.tags.map((t) => `<meta property="article:tag" content="${esc(t)}">\n`).join("")}`,
      data: [
        { "@type": "BlogPosting", headline: p.title, description: p.description, image: abs(p.og), datePublished: p.date.toISOString(), dateModified: p.updated.toISOString(), author: person, publisher: person, mainEntityOfPage: abs(path), keywords: p.tags.join(", "), wordCount: p.words, timeRequired: `PT${p.minutes}M`, inLanguage: config.lang },
        crumbs([config.name, ""], ["Блог", "blog/"], [p.title, path])
      ],
      main: `<div class="wrap page${toc ? " with-toc" : ""}"><article>
<header><nav class="crumbs" aria-label="Шлях"><a href="${base}blog/">Блог</a> / ${icon("markdown")}<span>${esc(p.source.split("/").pop())}</span></nav>
<h1 data-type>${esc(p.title)}</h1>${p.lead ? `<p class="lead">${esc(p.lead)}</p>` : ""}
<div class="meta">${badge(p)}${p.tags.map(tagLink).join("")}<span>${icon("calendar")}${time(p.date)}</span><span>${icon("clock")}${p.minutes} хв читання</span><span>${icon("typography")}${plural(p.words, "слово", "слова", "слів")}</span>${changed ? `<span>${icon("history")}Оновлено ${time(p.updated)}</span>` : ""}</div></header>
${p.cover ? `<div class="cover">${img(p.cover, { eager: true })}</div>` : ""}${tocMobile}<div class="text">${p.html}</div>
<p class="edit"><a href="https://github.com/${config.repo}/edit/${config.branch}/${encodeURI(p.source)}">${icon("pencil")}Редагувати на GitHub</a></p>
${contact(config.contact?.text, p.slug)}</article>${toc}</div>
${related.length ? `<section class="wrap list"><h2>Читайте також</h2><ul class="cards">${related.map(row).join("")}</ul></section>` : ""}`
    });
  };

  const tag = (name, posts) => {
    const path = `tags/${slugify(name)}/`;
    return layout({
      path, title: `Статті про ${name}`, description: `Усі статті блогу ${config.name} про ${name}: ${posts.map((p) => p.title).join(", ")}`.slice(0, 160),
      index: posts.length > 1, // сторінка з однією статтею пошуку не потрібна
      data: [crumbs([config.name, ""], ["Блог", "blog/"], [name, path])],
      main: `<section class="band"><div class="wrap"><nav class="crumbs" aria-label="Шлях"><a href="${base}blog/">Блог</a> / <span>${esc(name)}</span></nav><h1 data-type>${esc(name)}</h1><p class="lead">${plural(posts.length, "стаття", "статті", "статей")}</p></div></section><section class="wrap list"><ul class="cards">${posts.map(row).join("")}</ul></section>`
    });
  };

  const services = (p) => {
    const path = `${p.slug}/`;
    const { lead, code, groups } = parseServices(p.html);
    const item = (s) => `<article class="service"><span class="service-icon">${icon(s.icon)}</span><div class="service-body">${s.heading}${s.html}${botButton(p.slug, s.id, "Обговорити", "service-link")}</div></article>`;
    return layout({
      path, title: p.title, description: p.description, image: p.og,
      data: [
        crumbs([config.name, ""], [p.menu || p.title, path]),
        { "@type": "ItemList", name: p.title, itemListElement: groups.flatMap((g) => g.items).map((s, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": "Service", name: s.name, description: s.description, provider: person, areaServed: "UA" } })) }
      ],
      main: `<section class="hero offer"><div class="wrap"><div><h1 data-type>${esc(p.title)}</h1>${lead}${botButton(p.slug, "top")}</div>${code}</div></section>
<div class="wrap groups">${groups.map((g) => `<section class="group"><div class="group-head">${g.title}${g.items.length ? g.body : ""}</div>${g.items.length ? `<div class="services">${g.items.map(item).join("")}</div>` : `<div class="text">${g.body}</div>`}</section>`).join("\n")}
${contact(p.contact ?? config.contact?.text, p.slug)}</div>`,
      after: p.panel && config.contact?.url ? `<aside class="dock" id="dock" aria-label="Написати в Telegram" inert><p>${esc(p.panel)}</p>${botButton(p.slug, "panel")}<button type="button" aria-label="Закрити панель" title="Закрити">${icon("x")}</button></aside>` : ""
    });
  };

  const page = (p) => p.layout === "services" ? services(p) : layout({
    path: `${p.slug}/`, title: p.title, description: p.description, image: p.og,
    data: [crumbs([config.name, ""], [p.title, `${p.slug}/`])],
    main: `<div class="wrap page"><article><header><h1 data-type>${esc(p.title)}</h1></header><div class="text">${p.html}</div>${p.contact ? contact(p.contact, p.slug) : ""}</article></div>`
  });

  const notFound = () => layout({
    path: "404.html", title: "Сторінки немає", description: "Сторінку не знайдено", index: false,
    main: `<div class="wrap lost">
${lostGraph()}
<p class="lost-note">0 комітів на цій сторінці. Клацніть по квадратику, раптом допоможе.</p>
<div class="lost-body"><div>
<h1 data-type>404: сторінка пішла в .gitignore</h1>
<p>Статтю перейменували, видалили, або її ніколи не було.</p>
<a class="btn" href="${base}blog/">${icon("book")}До всіх статей</a>
</div>
<div><div class="window"><div class="bar"><span class="lights"></span><span class="file">${icon("terminal")}пошук сторінки</span></div>
<div class="lost-term" tabindex="0" role="log" aria-label="Термінал"><div class="lost-log"></div></div></div>
<div class="lost-keys">${["git blame", "git stash pop", "git push --force", "sudo знайди"].map((c) => `<button type="button">${c}</button>`).join("")}</div>
</div></div>
</div>
<script src="${base}404.js?v=${version}" defer></script>`
  });

  const sitemap = (entries) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.map(([path, date]) => `<url><loc>${abs(path)}</loc>${date ? `<lastmod>${date.toISOString()}</lastmod>` : ""}</url>`).join("\n")}
</urlset>
`;

  const feed = (posts) => `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${esc(config.name)}</title><link>${abs("blog/")}</link><description>${esc(config.blog.description)}</description><language>${config.lang}</language>
<atom:link href="${abs("feed.xml")}" rel="self" type="application/rss+xml"/>
${posts.slice(0, 20).map((p) => `<item><title>${esc(p.title)}</title><link>${abs(`posts/${p.slug}/`)}</link><guid>${abs(`posts/${p.slug}/`)}</guid><pubDate>${p.date.toUTCString()}</pubDate><description>${esc(p.description)}</description></item>`).join("\n")}
</channel></rss>
`;

  return { home, blog, post, tag, page, notFound, sitemap, feed };
}
