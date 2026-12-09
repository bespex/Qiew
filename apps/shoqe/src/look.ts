/*
 * The look of the slides: a kit theme for their colours and a form (band, hairline, none). The
 * presentation names them with `theme:` (frontmatter.ts); without a kit theme the slides follow the
 * viewer's colour theme. The viewer may override both for a file, to try one out, and write what
 * they chose into the presentation (backend: `save_theme`, only the line `theme:` changes).
 *
 * Toolbar, stage and side panel always keep the viewer's theme: the look is put on the deck alone.
 */
import { invoke } from "@tauri-apps/api/core";
import { swatch } from "@qiew/frame/toolbar";
import { effectiveView, viewIsDark } from "@qiew/frame/views";
import { THEMES as KIT } from "@bespex/themes";
import { type Meta, type Theme, SLIDE_THEMES, isDarkTheme, themeValue } from "./frontmatter";

/** What the viewer chose for a file; a missing part is as in the file. */
export interface Override {
  colors?: string;
  form?: Theme;
}

/** The look in effect. `colors` null: the viewer's colour theme. */
export interface Look {
  form: Theme;
  colors: string | null;
}

const storageKey = (path: string) => `shoqe.look:${path}`;

export function loadOverride(path: string): Override {
  try {
    const v = JSON.parse(localStorage.getItem(storageKey(path)) ?? "{}") as Override;
    return {
      ...(v.colors && SLIDE_THEMES.includes(v.colors) ? { colors: v.colors } : {}),
      ...(v.form && FORMS.some((f) => f.id === v.form) ? { form: v.form } : {}),
    };
  } catch {
    return {};
  }
}

function saveOverride(path: string, o: Override) {
  try {
    if (o.colors || o.form) localStorage.setItem(storageKey(path), JSON.stringify(o));
    else localStorage.removeItem(storageKey(path));
  } catch {
    /* it still applies for this session */
  }
}

export const effective = (meta: Meta, o: Override): Look => ({ form: o.form ?? meta.theme, colors: o.colors ?? meta.colors });

/** The kit theme the slides show: their own, else the viewer's. */
const shownTheme = (look: Look) => look.colors ?? effectiveView();

/** Puts the look on the deck (and so on everything copied from it, the side panel's pictures). */
export function applyLook(deck: HTMLElement, look: Look) {
  deck.dataset.theme = look.form;
  deck.dataset.sxTheme = shownTheme(look);
}

/** Whether the slides are dark (diagrams are drawn for it). */
export const lookDark = (look: Look) => (look.colors ? isDarkTheme(look.colors) : viewIsDark());

const FORMS: { id: Theme; label: string }[] = [
  { id: "shoqe", label: "Band" },
  { id: "shoqe-line", label: "Line" },
  { id: "plain", label: "Plain" },
];
/** The names the kit gives its themes (Dune, Cliff, …), not their ids; the slides' menu is English. */
const NAMES = new Map(KIT.map((t) => [t.id, t.name.en]));

const ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="12" rx="1.5" /><path d="M3.5 8.5h17M9 20.5h6M12 17v3.5" /></svg>`;

export interface LookMenuHost {
  /** The presentation shown: its path, its text and its front matter; null when none is open. */
  shown(): { path: string; content: string; meta: Meta } | null;
  /** The viewer changed the override: show the slides anew. */
  changed(): void;
}

/**
 * The menu "Slide Design" in Shoqe's toolbar, beside the slide buttons: theme and form of the
 * slides for this file, and writing them into the presentation.
 */
export function initLookMenu(host: LookMenuHost): { update(): void } {
  const tools = document.getElementById("doc-tools")!;
  const part = document.createElement("div");
  part.className = "tb-part tb-menu look-menu";
  part.innerHTML = `<button class="tb-btn" id="look-btn" title="Slide Design" aria-label="Slide Design" aria-haspopup="menu" aria-expanded="false">${ICON}</button>
    <div class="tb-dropdown has-themes look-dropdown" role="menu" hidden></div>`;
  tools.before(part);
  const btn = part.querySelector<HTMLButtonElement>("#look-btn")!;
  const menu = part.querySelector<HTMLElement>(".look-dropdown")!;
  let writable = false;
  let error = "";
  /** Written into the file, not yet read back: the override stays until the file says the same. */
  let written: { path: string; value: string | null } | null = null;

  const override = () => {
    const doc = host.shown();
    return doc ? loadOverride(doc.path) : {};
  };
  const set = (o: Override) => {
    const doc = host.shown();
    if (!doc) return;
    saveOverride(doc.path, o);
    error = "";
    host.changed();
    build();
  };

  function build() {
    const doc = host.shown();
    part.hidden = !doc;
    if (!doc) return;
    if (written?.path === doc.path && themeValue(doc.meta.theme, doc.meta.colors) === written.value) {
      saveOverride(doc.path, {});
      written = null;
    }
    const o = override();
    const look = effective(doc.meta, o);
    btn.classList.toggle("overridden", Boolean(o.colors || o.form));
    const fileTheme = doc.meta.colors ?? effectiveView();
    const tile = (value: string, id: string, label: string, checked: boolean) =>
      `<button class="tb-theme${value ? "" : " as-file"}" role="menuitemradio" data-colors="${value}" aria-checked="${checked}" title="${label}">${swatch(id)}<span class="tb-theme-name">${label}</span></button>`;
    const formButton = (value: string, label: string, checked: boolean) =>
      `<button type="button" role="menuitemradio" data-form="${value}" aria-checked="${checked}">${label}</button>`;
    const value = themeValue(look.form, look.colors);
    const inFile = themeValue(doc.meta.theme, doc.meta.colors);
    const canWrite = writable && value !== inFile;
    menu.innerHTML =
      `<div class="tb-menu-label">Slide Theme</div><div class="tb-themes" role="group" aria-label="Slide Theme">` +
      tile("", fileTheme, doc.meta.colors ? `File (${NAMES.get(doc.meta.colors)})` : "As in File", !o.colors) +
      SLIDE_THEMES.map((id) => tile(id, id, NAMES.get(id)!, o.colors === id)).join("") +
      `</div><div class="tb-menu-label">Form</div><div class="look-forms" role="group" aria-label="Form">` +
      formButton("", "As in File", !o.form) +
      FORMS.map((f) => formButton(f.id, f.label, o.form === f.id)).join("") +
      `</div><div class="tb-menu-sep"></div>` +
      `<button class="tb-item look-write" role="menuitem"${canWrite ? "" : " disabled"}>Write into Presentation<code>${value ? `theme: ${value}` : "no theme"}</code></button>` +
      (error ? `<div class="look-error">${error.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</div>` : "");
  }

  menu.addEventListener("click", async (e) => {
    const t = e.target as HTMLElement;
    const doc = host.shown();
    if (!doc) return;
    const colors = t.closest<HTMLElement>("[data-colors]");
    if (colors) return set({ ...override(), colors: colors.dataset.colors || undefined });
    const form = t.closest<HTMLElement>("[data-form]");
    if (form) return set({ ...override(), form: (form.dataset.form as Theme) || undefined });
    if (t.closest(".look-write")) {
      const look = effective(doc.meta, override());
      try {
        const value = themeValue(look.form, look.colors);
        await invoke("save_theme", { path: doc.path, base: doc.content, value });
        // The file says it now; the override goes once the reload shows it (build).
        written = { path: doc.path, value };
        error = "";
      } catch (err) {
        error = String(err);
      }
      build();
    }
  });

  const setOpen = async (open: boolean) => {
    if (open) {
      const doc = host.shown();
      writable = doc ? await invoke<boolean>("theme_writable", { path: doc.path }).catch(() => false) : false;
      error = "";
      build();
    }
    menu.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
  };
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    void setOpen(menu.hidden === true);
  });
  // A click in the menu rebuilds it, so its target is gone by now: ask the path the click took.
  document.addEventListener("click", (e) => {
    if (!menu.hidden && !e.composedPath().includes(part)) void setOpen(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !menu.hidden) {
      e.preventDefault();
      void setOpen(false);
      btn.focus();
    }
  });

  build();
  return { update: build };
}
