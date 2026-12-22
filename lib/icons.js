import octicons from "@primer/octicons";

/** Іконка GitHub, вбудована в сторінку. Назви: https://primer.style/octicons */
export const icon = (name, cls = "") => {
  if (!octicons[name]) throw new Error(`Немає іконки «${name}». Список: https://primer.style/octicons`);
  return octicons[name].toSVG({ width: 16, ...(cls && { class: `octicon ${cls}` }) });
};

const FILES = { sql: "database", bash: "terminal", sh: "terminal", powershell: "terminal", md: "markdown", json: "gear", yaml: "gear", yml: "gear", text: "file" };
export const fileIcon = (lang) => icon(FILES[lang] ?? "file-code");

const LINKS = { github: "mark-github", telegram: "paper-airplane", email: "mail" };
export const linkIcon = (name) => icon(LINKS[name.toLowerCase()] ?? "link");
