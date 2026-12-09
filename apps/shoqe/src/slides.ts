/*
 * Deck → the slides in the page (KONZEPT.md, 1 and 3): kinds and columns, header, footer and page
 * number, background and side pictures, the colours a presentation sets, all through the shared
 * Markdown pipeline. Every slide is in the page; the stage shows one (stage.ts). How slides look
 * comes from styles.css: Shoqe's look over the roles of a kit theme (look.ts puts it on the deck).
 */
import { invoke } from "@tauri-apps/api/core";
import { assetSrc } from "@qiew/frame/reload";
import { ABSOLUTE, type Markdown, joinPath, sanitize } from "@qiew/frame/markdown";
import { isDark } from "./color";
import { type Deck, type Picture, type Slide, type Token, takeImages } from "./deck";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Header and footer: one line of inline Markdown, images sized like in the slide (`![h:24](logo.svg)`). */
function inlineHtml(md: Markdown, text: string): string {
  const tokens = md.parseInline(text, {});
  for (const t of tokens) if (t.children) t.children = takeImages(t.children).kept;
  return sanitize(md.renderer.render(tokens, md.options, {}));
}

function bodyHtml(md: Markdown, slide: Slide): string {
  const render = (tokens: Token[]) => sanitize(md.renderer.render(tokens, md.options, {}));
  if (slide.split.length > 1) {
    // A heading that opens the first column stands over all of them.
    const [first, ...others] = slide.columns;
    const head = first[0]?.type === "heading_open" ? first.slice(0, 3) : [];
    const columns = [first.slice(head.length), ...others];
    const cols = columns.map((c, i) => `<div class="col" style="flex: ${slide.split[i]} 1 0">${render(c)}</div>`);
    return `${head.length ? render(head) : ""}<div class="slide-cols">${cols.join("")}</div>`;
  }
  return render(slide.columns.flat());
}

/** A picture that fills its box: `cover`, `contain`, `auto` (its own size) or a percentage of the width. */
function pictureHtml(cls: string, p: Picture): string {
  const pct = /^\d+(\.\d+)?%$/.test(p.size);
  const fit = pct ? "contain" : p.size === "auto" ? "none" : p.size === "contain" ? "contain" : "cover";
  const style = pct ? `object-fit: contain; width: ${p.size}; height: auto` : `object-fit: ${fit}`;
  return `<div class="${cls}"><img src="${esc(p.src)}" alt="${esc(p.alt)}" style="${style}"></div>`;
}

/** The style attribute of a slide: the colours and backgrounds its directives set. */
function slideStyle(s: Slide): string {
  const { look } = s;
  const out: string[] = [];
  if (s.side) out.push(`--split: ${s.side.width}%`);
  if (look.backgroundcolor) out.push(`--sbg: ${look.backgroundcolor}`);
  if (look.color) out.push(`--sfg: ${look.color}`);
  if (look.backgroundimage && !/^url\(/i.test(look.backgroundimage.trim())) {
    out.push(`background-image: ${look.backgroundimage}`);
    out.push(`background-size: ${look.backgroundsize || "cover"}`);
    out.push(`background-position: ${look.backgroundposition || "center"}`);
    out.push(`background-repeat: ${look.backgroundrepeat || "no-repeat"}`);
  }
  return out.join("; ");
}

/** Paragraphs that hold nothing but an image grow to fill the room left, like diagrams; sized images keep their size. */
function markPictures(root: HTMLElement) {
  root.querySelectorAll<HTMLParagraphElement>(".slide-body p").forEach((p) => {
    const only = p.children.length === 1 && p.firstElementChild!.matches("img:not([style]), picture") && !p.textContent!.trim();
    if (only) p.classList.add("picture");
  });
}

/** Builds the slides of `deck` into `root`. */
export function renderSlides(md: Markdown, deck: Deck, root: HTMLElement) {
  const { meta, slides } = deck;
  let chapters = 0;
  root.innerHTML = slides
    .map((s, i) => {
      const cls = ["slide", `kind-${s.kind}`];
      // Chapter slides go through the theme's four areas in turn (Bunt shows them, styles.css)
      const area = s.kind === "section" ? ` data-area="${(chapters++ % 4) + 1}"` : "";
      if (s.invert) cls.push("invert");
      if (s.split.length > 1) cls.push("columns");
      if (s.side) cls.push(`side-${s.side.side}`);
      if (s.look.backgroundcolor && !s.look.color) cls.push("pick-fg");
      const footer = s.look.footer || s.page !== null;
      return (
        `<section class="${cls.join(" ")}" style="${esc(slideStyle(s))}" data-index="${i}" data-line="${s.start + 1}"${area} aria-label="${esc(s.title || `Slide ${i + 1}`)}">` +
        (s.background ? pictureHtml("slide-bg", s.background) : "") +
        (s.side ? pictureHtml("slide-side", s.side) : "") +
        (s.look.header ? `<header class="bar slide-header"><div>${inlineHtml(md, s.look.header)}</div></header>` : "") +
        `<div class="slide-body">${bodyHtml(md, s)}</div>` +
        (footer ? `<footer class="bar slide-footer"><div>${inlineHtml(md, s.look.footer)}</div><div class="pg">${s.page ?? ""}</div></footer>` : "") +
        `</section>`
      );
    })
    .join("");
  if (meta.lang) root.lang = meta.lang;
  else root.removeAttribute("lang");
  markPictures(root);
  markDark(root);
}

/** Marks the slides whose background is dark; again whenever the colour theme changes. */
export function markDark(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>(":scope > .slide").forEach((s) => {
    s.classList.toggle("dark", isDark(getComputedStyle(s).backgroundColor));
  });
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
      img.src = assetSrc(real);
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
        return real ? [ABSOLUTE.test(u) ? u : assetSrc(real), ...descriptor].join(" ") : null;
      })
      .filter(Boolean)
      .join(", ");
  });
}
