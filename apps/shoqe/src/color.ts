/*
 * How light a colour is, from the form the browser computes (`rgb(…)`, `rgba(…)`, `color(srgb …)`).
 * Shoqe uses it to tell dark slides from light ones: the band of header and footer is darkened more
 * on a dark slide, and a slide with a background colour but no text colour gets light or dark text.
 */

/** The relative luminance (WCAG) of `css`, 0 to 1; null for a form it cannot read. */
export function luminance(css: string): number | null {
  let rgb: number[] | null = null;
  const m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(css.trim());
  if (m) rgb = [m[1], m[2], m[3]].map((v) => Number(v) / 255);
  const c = /^color\(\s*srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/i.exec(css.trim());
  if (c) rgb = [c[1], c[2], c[3]].map(Number);
  if (!rgb || rgb.some((v) => Number.isNaN(v))) return null;
  const [r, g, b] = rgb.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Whether text on `css` reads better light than dark. Light text wins below the luminance where
 * both reach the same contrast with white and with near-black.
 */
export function isDark(css: string): boolean {
  const l = luminance(css);
  return l !== null && l < 0.18;
}
