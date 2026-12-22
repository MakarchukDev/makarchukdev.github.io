// Число 404 на графіку внесків, як у профілі GitHub
const FOUR = ["X..X", "X..X", "XXXX", "...X", "...X"];
const ZERO = [".XX.", "X..X", "X..X", "X..X", ".XX."];
const TWO = ["XXX.", "...X", ".XX.", "X...", "XXXX"];
const COLS = 38, ROWS = 7, LEFT = 10; // на телефоні CSS ховає по 5 крайніх стовпчиків

const draw = (...glyphs) => new Set(glyphs.flatMap((glyph, i) => glyph.flatMap((row, y) =>
  [...row].flatMap((ch, x) => ch === "X" ? [`${LEFT + i * 7 + x}:${y + 1}`] : []))));

/** Клітинки йдуть стовпчиками. data-l: рівень від 0 до 4, data-w: клітинка числа 200 для фіналу */
export function lostGraph() {
  const lit = draw(FOUR, ZERO, FOUR), win = draw(TWO, ZERO, ZERO);
  let seed = 404; // однаковий візерунок у кожній збірці
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let cells = "";
  for (let x = 0; x < COLS; x++) {
    for (let y = 0; y < ROWS; y++) {
      const free = x < LEFT - 1 || x > LEFT + 18 || y === 0 || y === ROWS - 1; // навколо цифр чисто
      const level = lit.has(`${x}:${y}`) ? (random() < 0.4 ? 3 : 4) : free && random() < 0.2 ? 1 : 0;
      cells += `<i style="--x:${x}"${level ? ` data-l="${level}"` : ""}${win.has(`${x}:${y}`) ? " data-w" : ""}></i>`;
    }
  }
  return `<div class="lost-graph" aria-hidden="true">${cells}</div>`;
}
