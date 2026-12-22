import { icon } from "./icons.js";
import { plain } from "./util.js";

/** «icon: server; id: backend» → { icon, id } */
const options = (text = "") => Object.fromEntries(text.split(";").map((s) => s.split(":").map((x) => x.trim())).filter(([k, v]) => k && v));
const checks = (html) => html.replaceAll("<ul>", '<ul class="checks">').replaceAll("<li>", `<li>${icon("check")}<span>`).replaceAll("</li>", "</span></li>");
// Абзац лише з `коду` це стек
const stack = (html) => html.replace(/<p>((?:<code>[^<]*<\/code>\s*)+)<\/p>/g, (_, codes) => `<p class="stack">${codes.trim()}</p>`);

/**
 * Розкладає звичайний Markdown на сторінку послуг:
 * «##» група, «###» послуга, <!-- icon: …; id: … --> її іконка й мітка для бота.
 */
export function parseServices(html) {
  const [intro, ...sections] = html.split(/(?=<h2 )/);
  const code = intro.match(/<figure class="window">[\s\S]*?<\/figure>/)?.[0] ?? "";
  return {
    lead: intro.replace(code, "").trim(),
    code,
    groups: sections.map((section) => {
      const [head, ...items] = section.split(/(?=<h3 )/);
      const [, title, body] = head.match(/^(<h2 [\s\S]*?<\/h2>)([\s\S]*)$/);
      return {
        title, body: body.trim(),
        items: items.map((item) => {
          const [, heading, rest] = item.match(/^(<h3 [\s\S]*?<\/h3>)([\s\S]*)$/);
          const comment = rest.match(/<!--([\s\S]*?)-->/);
          const set = options(comment?.[1]);
          const text = rest.replace(comment?.[0] ?? "", "").trim();
          return {
            heading, name: plain(heading), id: set.id ?? heading.match(/id="([^"]*)/)[1], icon: set.icon ?? "code",
            description: plain(text.match(/<p>([\s\S]*?)<\/p>/)?.[1] ?? ""),
            html: stack(checks(text))
          };
        })
      };
    })
  };
}
