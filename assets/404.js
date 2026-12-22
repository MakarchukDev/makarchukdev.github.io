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
    "sudo знайди": "[sudo] пароль: ********\nВас немає у списку sudoers.\nПро цей випадок повідомлено мамі.",
    "git push": "404 → 200 OK\nЗмійка нагодована, графік чистий.\nСторінки все одно немає, але ви герой."
  };
  const line = (className, text) => {
    const el = document.createElement("div");
    el.className = className;
    el.textContent = text;
    return el;
  };
  const untried = new Set(Object.keys(answers).filter((c) => c !== checkout && c !== "git push"));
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
  const graph = $(".lost-graph"), cells = [...graph.children], start = note.textContent;
  const initial = cells.map((c) => [c.dataset.l, c.style.getPropertyValue("--x")]);
  const rules = new Intl.PluralRules("uk");
  const plural = (n, one, few, many) => `${n} ${{ one, few }[rules.select(n)] ?? many}`;
  const commits = (n) => plural(n, "коміт", "коміти", "комітів");
  const jokes = [
    [60, "За цей час стаття вже написалась би."],
    [30, "Сторінки немає, зате графік зелений. Залийте його весь."],
    [10, "Рекрутери вже дивляться ваш профіль."],
    [1, "Сторінка досі не з'явилась."]
  ];
  const mine = new Set();
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const visible = () => cells.filter((c) => c.offsetWidth); // на телефоні крайні стовпчики сховані
  const level = (cell, l) => { if (l) cell.dataset.l = l; else delete cell.dataset.l; };
  let state = "paint"; // paint → snake → won
  let brush = null; // true фарбує, false стирає, null не малюємо
  let again = false; // натиснули вже після фіналу

  function paint(cell) {
    const on = cell.dataset.l > 1;
    brush ??= !on;
    if (state !== "paint" || on === brush) return;
    cell.style.setProperty("--x", 0); // без затримки, яка потрібна лише першій появі
    level(cell, brush && 4);
    if (brush) mine.add(cell); else mine.delete(cell);
    const n = mine.size, empty = visible().filter((c) => !c.dataset.l).length;
    if (!empty) return finale(cell);
    note.textContent = !n ? start : `${commits(n)} від вас. ${empty <= 15 ? `${rules.select(empty) === "one" ? "Лишився" : "Лишилось"} ${plural(empty, "квадратик", "квадратики", "квадратиків")}!` : jokes.find(([min]) => n >= min)[1]}`;
  }

  /* Фінал: хвиля від останньої клітинки, потім змійка з'їдає графік і лишає по собі 200 */
  async function finale(last) {
    state = "snake";
    graph.classList.add("won");
    for (const c of cells) c.style.setProperty("--x", 0);
    note.textContent = "Графік повний. О ні, хтось зголоднів...";
    const field = visible(), rows = 7;
    const place = new Map(field.map((c, i) => [c, [Math.floor(i / rows), i % rows]]));
    // Вниз одним стовпчиком, вгору наступним
    const route = field.map((_, i) => {
      const x = Math.floor(i / rows), y = i % rows;
      return field[x * rows + (x % 2 ? rows - 1 - y : y)];
    });
    const digest = (cell) => level(cell, "w" in cell.dataset && 4);

    if (motion) {
      const [lx, ly] = place.get(last);
      for (const [c, [x, y]] of place) {
        c.animate([{ scale: 1 }, { scale: 1.35, background: "#fd8c73" }, { scale: 1 }], { duration: 420, delay: Math.hypot(x - lx, y - ly) * 28, easing: "ease-out" });
      }
      await wait(1300);
      const size = 9, time = 4200, total = route.length + size;
      await new Promise((done) => {
        let begin, head = -1;
        const frame = (now) => {
          begin ??= now;
          const to = motion ? Math.min(total, Math.floor((now - begin) / time * total)) : total;
          while (head < to) {
            head++;
            const tail = route[head - size];
            if (tail) { delete tail.dataset.s; digest(tail); }
            for (let i = 0; i < size; i++) {
              const c = route[head - i];
              if (c) c.dataset.s = i ? 1 : 0;
            }
          }
          if (head < total) return requestAnimationFrame(frame);
          done();
        };
        requestAnimationFrame(frame);
      });
    }
    for (const c of cells) { delete c.dataset.s; digest(c); }
    if (motion) {
      const score = field.filter((c) => c.dataset.l);
      for (const c of score) {
        c.animate([{ translate: "0 0" }, { translate: "0 -45%" }, { translate: "0 0" }], { duration: 450, delay: place.get(c)[0] * 30, easing: "ease-in-out", iterations: 2 });
      }
    }
    note.textContent = `${commits(mine.size)}, і 404 перетворилось на 200. Клацніть по графіку, щоб почати знову.`;
    state = "won";
    exec("git push");
  }

  function reset() {
    state = "paint";
    graph.classList.remove("won");
    mine.clear();
    cells.forEach((c, i) => { c.style.setProperty("--x", initial[i][1]); level(c, initial[i][0]); });
    note.textContent = start;
  }

  // Мишею можна малювати, не відпускаючи кнопку. Пальцем теж: вбік малює, вгору і вниз прокручує
  graph.addEventListener("pointerdown", (e) => {
    again = state === "won";
    if (e.button || state !== "paint" || !e.target.matches("i")) return;
    if (e.pointerType === "mouse") { e.preventDefault(); paint(e.target); } else brush = null;
  });
  graph.addEventListener("pointermove", (e) => {
    if (e.buttons !== 1 || state !== "paint") return;
    const touch = e.pointerType !== "mouse";
    if (touch) brush = true; else if (brush === null) return;
    // Палець товщий за клітинку, тому фарбує ще й сусідні
    const step = touch ? cells.find((c) => c.offsetWidth).offsetWidth + 2 : 0;
    for (const dy of touch ? [0, -step, step] : [0]) {
      const cell = document.elementFromPoint(e.clientX, e.clientY + dy);
      if (cell?.parentNode === graph) paint(cell);
    }
  });
  graph.addEventListener("click", (e) => {
    if (state === "won") { if (again) reset(); }
    else if (e.pointerType !== "mouse" && brush === null && e.target.matches("i")) paint(e.target);
    brush = null;
  });
  addEventListener("pointerup", (e) => { if (e.pointerType === "mouse") brush = null; });
}
