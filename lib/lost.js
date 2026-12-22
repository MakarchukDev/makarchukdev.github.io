// Число 404 на графіку внесків, як у профілі GitHub
const FOUR = ["X..X", "X..X", "XXXX", "...X", "...X"];
const ZERO = [".XX.", "X..X", "X..X", "X..X", ".XX."];
const COLS = 38, ROWS = 7, LEFT = 10; // на телефоні CSS ховає по 5 крайніх стовпчиків

/** Клітинки йдуть стовпчиками, рівень від 0 до 4 */
export function lostGraph() {
  const lit = new Set();
  [FOUR, ZERO, FOUR].forEach((glyph, i) => glyph.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === "X") lit.add(`${LEFT + i * 7 + x}:${y + 1}`);
  })));
  let seed = 404; // однаковий візерунок у кожній збірці
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let cells = "";
  for (let x = 0; x < COLS; x++) {
    for (let y = 0; y < ROWS; y++) {
      const free = x < LEFT - 1 || x > LEFT + 18 || y === 0 || y === ROWS - 1; // навколо цифр чисто
      const level = lit.has(`${x}:${y}`) ? (random() < 0.4 ? 3 : 4) : free && random() < 0.2 ? 1 : 0;
      cells += `<i style="--x:${x}"${level ? ` data-l="${level}"` : ""}></i>`;
    }
  }
  return `<div class="lost-graph" aria-hidden="true">${cells}</div>`;
}
