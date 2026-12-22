// Сторінка 404: термінал із жартами і графік, який можна зафарбувати.
// Підключається після app.js і користується його друкарською машинкою.
{
  const term = $(".lost-term"), log = $(".lost-log"), note = $(".lost-note");
  let path = location.pathname;
  try { path = decodeURIComponent(path); } catch { /* зламане кодування в адресі */ }
  if (path.length > 48) path = `${path.slice(0, 47)}…`;

  const checkout = `git checkout ${path}`;
  const answers = {
    [checkout]: `error: '${path}' не знайдено в жодній гілці\nhint: можливо, вийшла по каву`,
    "git blame": "100%  (ви, щойно)     відкрили цю адресу\n  0%  (автор сайту)   взагалі спав",
    "git stash pop": "Знайдено у схованці:\n  14 файлів final_final_2.php\n  1 TODO з 2019 року\nСторінки серед них немає.",
    "git push --force": "Тисну...\nТисну сильніше...\nСторінка не з'явилась, зате зник код колеги.",
    "sudo знайди": "[sudo] пароль: ********\nВас немає у списку sudoers.\nПро цей випадок повідомлено мамі."
  };
  const line = (className, text) => {
    const el = document.createElement("div");
    el.className = className;
    el.textContent = text;
    return el;
  };
  const untried = new Set(Object.keys(answers).filter((c) => c !== checkout));
  let typing, run;

  async function exec(command) {
    const id = run = Symbol();
    typing?.stop(); // не чекаємо, поки допишеться попередня команда
    for (const el of $$("[hidden]", log)) el.hidden = false;
    log.replaceChildren(...[...log.children].slice(-4));

    const input = line("lost-cmd", command);
    let text = answers[command];
    if (untried.delete(command) && !untried.size) text += "\n\nВи спробували все. Сторінки справді немає.";
    const output = line("lost-out", text);
    output.hidden = true;
    log.append(input, output);
    term.scrollTop = term.scrollHeight;
    if (motion) {
      typing = new Typist(input);
      await typing.type(45);
      await new Promise((r) => setTimeout(r, 250));
    }
    if (id !== run) return;
    output.hidden = false;
    term.scrollTop = term.scrollHeight;
  }

  exec(checkout);
  for (const b of $$(".lost-keys button")) b.onclick = () => exec(b.textContent);

  /* Графік: кожна зафарбована клітинка це коміт */
  const graph = $(".lost-graph"), start = note.textContent;
  const rules = new Intl.PluralRules("uk"), forms = { one: "коміт", few: "коміти" };
  const jokes = [
    [60, "За цей час стаття вже написалась би."],
    [30, "Сторінки немає, зате графік зелений."],
    [10, "Рекрутери вже дивляться ваш профіль."],
    [1, "Сторінка досі не з'явилась."]
  ];
  const mine = new Set();
  let brush = null; // true фарбує, false стирає, null не малюємо

  const paint = (cell) => {
    const on = cell.dataset.l > 1;
    brush ??= !on;
    cell.style.setProperty("--x", 0); // без затримки, яка потрібна лише першій появі
    if (on === brush) return;
    if (brush) { cell.dataset.l = 4; mine.add(cell); } else { delete cell.dataset.l; mine.delete(cell); }
    const n = mine.size;
    note.textContent = n ? `${n} ${forms[rules.select(n)] ?? "комітів"} від вас. ${jokes.find(([min]) => n >= min)[1]}` : start;
  };
  // Мишею можна малювати, не відпускаючи кнопку. На телефоні рух пальцем лишається прокруткою
  graph.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button || !e.target.matches("i")) return;
    e.preventDefault();
    paint(e.target);
  });
  graph.addEventListener("pointerover", (e) => {
    if (e.buttons === 1 && brush !== null && e.target.matches("i")) paint(e.target);
  });
  graph.addEventListener("click", (e) => {
    if (e.pointerType !== "mouse" && e.target.matches("i")) paint(e.target);
    brush = null;
  });
  addEventListener("pointerup", (e) => { if (e.pointerType === "mouse") brush = null; });
}
