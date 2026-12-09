/**
 * The ```mermaid blocks of a Markdown page (placeholders left by `createMarkdown()`), drawn the same
 * way in every viewer that shows Markdown.
 */
import { invoke } from "@tauri-apps/api/core";
import { drawDiagram } from "./mermaid";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const MAIQE_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5h5v5M19 5l-7 7M17 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4"/></svg>`;
const openButton = () =>
  `<button class="mermaid-open" type="button" title="Open in Maiqe: zoom, move, save as SVG" aria-label="Open in Maiqe">${MAIQE_ICON}<span>Maiqe</span></button>`;

let maiqe: Promise<boolean> | null = null;
/** Whether Maiqe is installed; asked once. */
const hasMaiqe = () => (maiqe ??= invoke<boolean>("has_viewer", { bin: "maiqe" }).catch(() => false));

export interface Diagrams {
  /** Draws the diagram placeholders in the page; a newer call overtakes an older one. */
  draw(): Promise<void>;
  /** Forgets the last drawings that worked (another file, another colour theme). */
  reset(): void;
}

/**
 * Draws the ```mermaid placeholders in `root`. A diagram with an error shows the last drawing that
 * worked, so a live reload does not flicker while one is being written. A diagram whose source was
 * drawn before is put in at once, before the page is painted, so a reload that leaves it unchanged
 * (a comment written elsewhere on the page) shows no placeholder in between. `prefix` keeps Mermaid's
 * element ids apart; `drawn` runs after a pass has finished (to lay out or search again).
 * A button on a diagram opens the same file in Maiqe, at that diagram (the backend needs
 * `has_viewer` and `open_in_viewer`). `dark` says whether to draw for a dark background, where the
 * page has colours of its own (Shoqe's slides); by default the colour theme decides.
 */
export function createDiagrams(root: HTMLElement, prefix: string, drawn: () => void = () => {}, dark?: () => boolean): Diagrams {
  let pass = 0;
  /** The last drawing of every diagram that worked, by its place in the page. */
  let lastGood: (string | undefined)[] = [];
  /** The drawings that worked, by their source (for the colour theme they were drawn in). */
  let bySource = new Map<string, string>();
  const KEEP = 64;

  root.addEventListener("click", (e) => {
    const btn = (e.target as Element).closest(".mermaid-open");
    const block = btn?.closest<HTMLElement>(".mermaid-block");
    if (!block) return;
    e.stopPropagation();
    const fence = Number(block.dataset.line);
    invoke("open_in_viewer", { bin: "maiqe", line: fence ? fence + 1 : null }).catch((err) => console.error(err));
  });

  return {
    reset() {
      lastGood = [];
      bySource = new Map();
    },
    async draw() {
      const mine = ++pass;
      const blocks = [...root.querySelectorAll<HTMLElement>(".mermaid-block")];
      if (!blocks.length) return;
      const sources = blocks.map((b) => b.querySelector(".mermaid-source")?.textContent ?? "");
      // Known diagrams now, without waiting for anything; the rest after.
      const known = blocks.map((block, i) => {
        const svg = bySource.get(sources[i]);
        if (svg) {
          lastGood[i] = svg;
          block.querySelector(".mermaid-source")?.remove();
          block.insertAdjacentHTML("beforeend", `<div class="mermaid-diagram">${svg}</div>`);
        }
        return svg !== undefined;
      });
      const handOver = await hasMaiqe();
      for (const [i, block] of blocks.entries()) {
        if (known[i]) {
          if (handOver) block.insertAdjacentHTML("beforeend", openButton());
          continue;
        }
        const source = sources[i];
        const { svg, error } = await drawDiagram(`${prefix}-${mine}-${i}`, source, dark?.());
        if (mine !== pass) return;
        if (svg) {
          lastGood[i] = svg;
          bySource.set(source, svg);
          if (bySource.size > KEEP) bySource.delete(bySource.keys().next().value!);
        }
        const shown = svg ?? lastGood[i];
        if (shown) block.querySelector(".mermaid-source")?.remove();
        if (error) {
          const what = shown ? "This diagram has an error – showing the last version that worked" : "This diagram cannot be drawn";
          block.insertAdjacentHTML("afterbegin", `<pre class="mermaid-error"><b>${what}</b>${esc(error)}</pre>`);
        }
        if (shown) block.insertAdjacentHTML("beforeend", `<div class="mermaid-diagram">${shown}</div>`);
        if (shown && handOver) block.insertAdjacentHTML("beforeend", openButton());
      }
      drawn();
    },
  };
}
