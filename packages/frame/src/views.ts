/**
 * The colour theme of a viewer: one of the be spex kit's themes (@bespex/themes), the same set as in
 * every be spex app. Each app stores its own choice; without one ("auto") the system's light or dark
 * setting decides. Qiew offers only the colour theme: its style is fixed (`calm`).
 */
import { getCurrentWindow } from "@tauri-apps/api/window";
import { AUTO, THEMES, apply, normalize } from "@bespex/themes";
import { appId } from "./app";

/** The kit's light and dark theme, which "auto" shows. */
export { AUTO };

export type ViewId = string;

/** The themes in the order of the menu: "auto" first, then the kit's set. */
export const VIEWS: { id: ViewId; label: string; dark: boolean }[] = [
  { id: "auto", label: "Automatic", dark: false },
  ...THEMES.map((t) => ({ id: t.id, label: t.name.en, dark: t.scheme === "dark" })),
];

/** Qiew's own colour themes before the kit, and the theme a stored choice moves to. */
const FORMER: Record<string, ViewId> = { "soft-light": "paper", "soft-dark": "graphite", nord: "fjord" };

const storageKey = () => `${appId()}.view`;
const systemDark = matchMedia("(prefers-color-scheme: dark)");

/** The stored choice ("auto" counts as none), with a former scheme moved to its theme. */
export function storedView(): ViewId | null {
  try {
    const v = localStorage.getItem(storageKey());
    if (v === null) return null;
    const theme = normalize({ theme: FORMER[v] ?? v }).theme;
    return theme === "auto" ? null : theme;
  } catch {
    return null;
  }
}

export function saveView(id: ViewId) {
  try {
    if (id === "auto") localStorage.removeItem(storageKey());
    else localStorage.setItem(storageKey(), id);
  } catch {
    /* the theme still applies for this session */
  }
}

/** The theme shown: the stored one, else the kit's light or dark one as the system is. */
export function effectiveView(): ViewId {
  return storedView() ?? (systemDark.matches ? AUTO.dark : AUTO.light);
}

/** Whether the theme shown is a dark one. */
export function viewIsDark(): boolean {
  return VIEWS.find((v) => v.id === effectiveView())?.dark ?? systemDark.matches;
}

/** Applies a theme; without one ("auto") the stylesheet follows the system's light/dark setting. */
export function applyView(id: ViewId | null) {
  apply({ theme: id ?? "auto", style: "calm" });
  const dark = (id && VIEWS.find((v) => v.id === id)?.dark) ?? systemDark.matches;
  // Lets the system window frame follow the theme where the platform supports it.
  getCurrentWindow().setTheme(dark ? "dark" : "light").catch(() => {});
}

export function onSystemThemeChange(cb: () => void) {
  systemDark.addEventListener("change", cb);
}

/** Calls `cb` whenever the theme shown changes: another choice, or the system's light/dark with "auto". */
export function onViewChange(cb: () => void) {
  new MutationObserver(cb).observe(document.documentElement, { attributes: true, attributeFilter: ["data-sx-theme"] });
  systemDark.addEventListener("change", cb);
}
