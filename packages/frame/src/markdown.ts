/**
 * The Markdown pipeline the viewers share (Marq for documents, Shoqe for presentations): one way
 * to turn Markdown into safe HTML, so a document looks and behaves the same in every viewer.
 *
 * - `createMarkdown()`: markdown-it with GitHub-style heading ids, the source line on every block
 *   (`data-line`, for --line and comments), ```mermaid blocks as placeholders and formulas
 *   (math.ts). What a viewer adds on top (its own rules) it adds to the instance it gets.
 * - `sanitize()`: DOMPurify over the rendered HTML. Nothing from the file is run.
 * - `resolveImages()`: relative images resolve against the Markdown file.
 *
 * The ```mermaid placeholders are drawn by `createDiagrams()` (diagrams.ts).
 *
 * Kept the same for every viewer: no switches for one of them. What only one viewer needs is
 * built on top of what this returns (tokens, HTML), in the viewer.
 */
import MarkdownIt from "markdown-it";
import DOMPurify from "dompurify";
import { convertFileSrc } from "@tauri-apps/api/core";
import { installMath } from "./math";

export type Markdown = InstanceType<typeof MarkdownIt>;

/** A link or image address with a scheme, or protocol-relative: not a path in the file system. */
export const ABSOLUTE = /^([a-z][a-z0-9+.-]*:|\/\/)/i;

export function createMarkdown(): Markdown {
  const md = new MarkdownIt({ html: true, linkify: true, typographer: false });

  // GitHub-style heading ids, so in-document links like [x](#setup) work.
  md.core.ruler.push("heading_ids", (state) => {
    const seen = new Map<string, number>();
    state.tokens.forEach((tok, i) => {
      if (tok.type !== "heading_open") return;
      const text = state.tokens[i + 1]?.content ?? "";
      const base = text.toLowerCase().trim().replace(/[^\p{L}\p{N}\s-]/gu, "").replace(/\s/g, "-");
      const n = seen.get(base) ?? 0;
      seen.set(base, n + 1);
      tok.attrSet("id", n ? `${base}-${n}` : base);
    });
  });

  // Blocks remember the line of the Markdown file they start on, so a line can be shown (--line).
  md.core.ruler.push("source_lines", (state) => {
    for (const tok of state.tokens) {
      if (tok.map && tok.nesting !== -1) tok.attrSet("data-line", String(tok.map[0] + 1));
    }
  });

  // ```mermaid blocks become diagrams. Rendering leaves a placeholder that holds the source (shown
  // until the diagram is drawn, and when it cannot be); createDiagrams() (diagrams.ts) draws them afterwards,
  // because Mermaid draws asynchronously and is loaded only for documents that have diagrams.
  const plainFence = md.renderer.rules.fence!;
  md.renderer.rules.fence = (tokens, idx, options, env, self) => {
    const tok = tokens[idx];
    if (tok.info.trim().split(/\s+/)[0].toLowerCase() !== "mermaid") return plainFence(tokens, idx, options, env, self);
    const line = tok.attrGet("data-line");
    return `<div class="mermaid-block"${line ? ` data-line="${line}"` : ""}><pre class="mermaid-source"><code>${md.utils.escapeHtml(tok.content)}</code></pre></div>\n`;
  };

  // $…$, $$…$$ and ```math become formulas, drawn afterwards like the diagrams (see math.ts).
  installMath(md);
  return md;
}

/** Rendered HTML made safe to show: no scripts, no handlers. */
export const sanitize = (html: string): string => DOMPurify.sanitize(html);

/** `rel` (as written in the file, URL-encoded or not) resolved against the folder `dir`. */
export function joinPath(dir: string, rel: string): string {
  const sep = dir.includes("\\") && !dir.includes("/") ? "\\" : "/";
  const parts = dir.split(/[\\/]/);
  for (const seg of decodeURI(rel).split(/[\\/]/)) {
    if (seg === "..") parts.pop();
    else if (seg !== "." && seg !== "") parts.push(seg);
  }
  return parts.join(sep);
}

/** A local image of the page: the file and the address as written. */
export interface LocalImage {
  file: string;
  src: string;
}

/**
 * Relative images in `root` resolve against the folder `dir` of the Markdown file, served via
 * asset://; the same for `<picture><source srcset>` (e.g. a separate image for dark mode).
 * Returns the local images, for an export that embeds them.
 */
export function resolveImages(root: HTMLElement, dir: string): Map<HTMLImageElement, LocalImage> {
  const images = new Map<HTMLImageElement, LocalImage>();
  root.querySelectorAll<HTMLImageElement>("img[src]").forEach((img) => {
    const src = img.getAttribute("src")!;
    if (ABSOLUTE.test(src)) return;
    const file = joinPath(dir, src);
    images.set(img, { file, src });
    img.src = convertFileSrc(file);
  });
  // A candidate is "<url> [descriptor]", several are separated by commas.
  root.querySelectorAll<HTMLSourceElement>("source[srcset]").forEach((source) => {
    source.srcset = source
      .getAttribute("srcset")!
      .split(",")
      .map((candidate) => {
        const [url, ...descriptor] = candidate.trim().split(/\s+/);
        const resolved = ABSOLUTE.test(url) ? url : convertFileSrc(joinPath(dir, url));
        return [resolved, ...descriptor].join(" ");
      })
      .join(", ");
  });
  return images;
}
