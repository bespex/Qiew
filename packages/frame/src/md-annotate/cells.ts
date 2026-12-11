/*
 * Comments on a row or a column of a table (apps/marq/KOMMENTARE.md, "Tabellenzeilen und -spalten").
 * A comment line between two rows would end the table, so the comment stands inside a cell, as an
 * inline HTML comment: a row's in its first cell, a column's in its header cell.
 *
 *   | Obst<!-- @ai[spalte]: alphabetisch --> | Preis |
 *   |---|---|
 *   | Apfel<!-- @ai[zeile]: Preis prüfen --> | 3 |
 *
 * It moves with its row or column, and the page looks as without it. Here: where the cells of a line
 * are and which comments they hold.
 */

export type CellKind = "zeile" | "spalte";

/** Where a table comment stands in its line. */
export interface CellComment {
  /** The cell it is in, counted from 0. */
  col: number;
  /** Its place in the line: from `start` up to (not including) `end`. */
  start: number;
  end: number;
  type: string;
  word: string | undefined;
  kind: CellKind;
  text: string;
}

const CELL = "<!--[ \\t]*@(ai|me|you)(?:#([\\p{L}\\p{N}_]+))?\\[(zeile|spalte)\\](?=[\\s:]|-->)[ \\t]*:?\\s*([\\s\\S]*?)\\s*-->";
const ONE = new RegExp(`^${CELL}$`, "u");

/** What an inline comment holds if it is a table comment (as in the page: `\\|` already read as `|`). */
export function parseCellComment(html: string) {
  const m = ONE.exec(html);
  return m && { type: m[1], word: m[2], kind: m[3] as CellKind, text: m[4] };
}

/** The cells of a table line: the content of each, from `from` to `to`, split as markdown-it does. */
export function cellsOf(line: string): { from: number; to: number }[] {
  const pipes: number[] = [];
  for (let i = 0; i < line.length; i++) if (line[i] === "|" && line[i - 1] !== "\\") pipes.push(i);
  const cells = [0, ...pipes.map((p) => p + 1)].map((from, i) => ({ from, to: pipes[i] ?? line.length }));
  // Before a leading pipe stands only what the containers put there, after a trailing one nothing
  if (pipes.length && /^[ \t>]*(?:(?:[-*+]|\d{1,9}[.)])[ \t]+)?$/.test(line.slice(0, pipes[0]))) cells.shift();
  if (pipes.length && !line.slice(pipes[pipes.length - 1] + 1).trim()) cells.pop();
  return cells;
}

/** Code spans blanked out, so that a comment quoted in one is not taken for one. */
const withoutCode = (s: string) => s.replace(/(?<!`)(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)/g, (m) => " ".repeat(m.length));

/** The table comments of a line, in the order they stand. */
export function cellComments(line: string): CellComment[] {
  const out: CellComment[] = [];
  cellsOf(line).forEach(({ from, to }, col) => {
    const cell = line.slice(from, to);
    const re = new RegExp(CELL, "gu");
    const seen = withoutCode(cell);
    for (let m; (m = re.exec(seen)); ) {
      const real = parseCellComment(cell.slice(m.index, m.index + m[0].length))!;
      out.push({ ...real, text: real.text.replace(/\\\|/g, "|"), col, start: from + m.index, end: from + m.index + m[0].length });
    }
  });
  return out;
}
