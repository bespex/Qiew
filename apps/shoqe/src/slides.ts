/*
 * Deck → the slides in the page (KONZEPT.md, 1 and 3): layouts, header and footer, images and the
 * placeholders of diagrams and formulas, all through the shared Markdown pipeline. Every slide is
 * in the page; the stage shows one (stage.ts).
 */
import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import { ABSOLUTE, type Markdown, joinPath, sanitize } from "@qiew/frame/markdown";
import type { Deck, Slide } from "./deck";
import { type Bar, fill } from "./frontmatter";

type Tokens = Slide["columns"][number];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Layouts that show the slide alone, without header and footer. */
const BARE = new Set(["title"]);

function barHtml(md: Markdown, cls: string, bar: Bar | null | undefined, values: Parameters<typeof fill>[1]): string {
  if (!bar) return "";
  const cell = (text: string) => `<div>${sanitize(md.renderInline(fill(text, values)))}</div>`;
  return `<div class="bar ${cls}">${bar.map(cell).join("")}</div>`;
}

function bodyHtml(md: Markdown, slide: Slide): string {
  const render = (tokens: Tokens) => sanitize(md.renderer.render(tokens, md.options, {}));
  const { name, split } = slide.layout;
  if (name === "columns" && slide.columns.length > 1) {
    // A heading that opens the first column stands over all of them.
    const [first, ...others] = slide.columns;
    const head = first[0]?.type === "heading_open" ? first.slice(0, 3) : [];
    const columns = [first.slice(head.length), ...others];
    const widths = split.length === columns.length ? split : columns.map(() => 1);
    const cols = columns.map((c, i) => `<div class="col" style="flex: ${widths[i]} 1 0">${render(c)}</div>`);
    return `${head.length ? render(head) : ""}<div class="slide-cols">${cols.join("")}</div>`;
  }
  if ((name === "image-left" || name === "image-right") && slide.image) {
    const picture = `<div class="slide-picture" style="flex: 0 0 ${split[0] ?? 45}%">${render(slide.image)}</div>`;
    const text = `<div class="slide-text">${render(slide.columns[0])}</div>`;
    return `<div class="slide-split ${name}">${name === "image-left" ? picture + text : text + picture}</div>`;
  }
  return render(slide.columns.flat());
}

/** Paragraphs that hold nothing but an image grow to fill the room left, like diagrams. */
function markPictures(root: HTMLElement) {
  root.querySelectorAll<HTMLParagraphElement>("p").forEach((p) => {
    const only = p.children.length === 1 && p.firstElementChild!.matches("img, picture") && !p.textContent!.trim();
    if (only) p.classList.add("picture");
  });
}

/** Builds the slides of `deck` into `root`. */
export function renderSlides(md: Markdown, deck: Deck, root: HTMLElement) {
  const { meta, slides } = deck;
  const total = slides.length;
  root.innerHTML = slides
    .map((s, i) => {
      const values = { title: meta.title, author: meta.author, date: meta.date, n: i + 1, total };
      const bare = BARE.has(s.layout.name);
      const header = bare ? null : s.header === undefined ? meta.header : s.header;
      const footer = bare ? null : s.footer === undefined ? meta.footer : s.footer;
      return (
        `<section class="slide layout-${s.layout.name}" data-index="${i}" data-line="${s.start + 1}" aria-label="${esc(s.title || `Slide ${i + 1}`)}">` +
        barHtml(md, "slide-header", header, values) +
        `<div class="slide-body">${bodyHtml(md, s)}</div>` +
        barHtml(md, "slide-footer", footer, values) +
        `</section>`
      );
    })
    .join("");
  if (meta.lang) root.lang = meta.lang;
  else root.removeAttribute("lang");
  markPictures(root);
}

/**
 * Relative images resolve against the folder `dir` of the presentation. The backend grants each
 * image on its own; one that is missing shows a frame with its path, so it is noticed.
 */
export async function resolveImages(root: HTMLElement, dir: string): Promise<void> {
  const imgs = [...root.querySelectorAll<HTMLImageElement>("img[src]")].filter((img) => !ABSOLUTE.test(img.getAttribute("src")!));
  const sources = [...root.querySelectorAll<HTMLSourceElement>("source[srcset]")];
  const candidates = sources.map((s) => s.getAttribute("srcset")!.split(",").map((c) => c.trim().split(/\s+/)));
  const wanted = [
    ...imgs.map((img) => joinPath(dir, img.getAttribute("src")!)),
    ...candidates.flat().filter(([url]) => !ABSOLUTE.test(url)).map(([url]) => joinPath(dir, url)),
  ];
  if (!wanted.length) return;
  const found = await invoke<(string | null)[]>("resolve_assets", { paths: wanted });
  const url = new Map(wanted.map((w, i) => [w, found[i]]));

  for (const img of imgs) {
    const src = img.getAttribute("src")!;
    const real = url.get(joinPath(dir, src));
    if (real) {
      img.src = convertFileSrc(real);
      continue;
    }
    const missing = document.createElement("span");
    missing.className = "img-missing";
    missing.textContent = `Bild fehlt: ${src}`;
    img.replaceWith(missing);
  }
  sources.forEach((source, i) => {
    source.srcset = candidates[i]
      .map(([u, ...descriptor]) => {
        const real = ABSOLUTE.test(u) ? u : url.get(joinPath(dir, u));
        return real ? [ABSOLUTE.test(u) ? u : convertFileSrc(real), ...descriptor].join(" ") : null;
      })
      .filter(Boolean)
      .join(", ");
  });
}
