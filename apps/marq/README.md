# Marq

**Markdown files, beautifully rendered – just to read.**

Marq turns a Markdown file into a clean, readable page: headings, tables, code, images. Follow links to other
documents and step back, like in a browser. It is a viewer: it never writes to your files – unless started with
`--annotate`, and then only to add, tick or remove comments (also on a single table row or column), in that file and the Markdown files beside it.

**Website:** https://bespex.github.io/marq/ · part of [be spex](https://bespex.github.io) – small, focused apps for Linux

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/marq-dark.png">
  <img src="docs/images/marq-light.png" alt="Marq showing a Markdown document with headings, a numbered list, a quote and a table">
</picture>

## Install

### With APT (Debian, Ubuntu, Linux Mint)

Once, add the be spex repository:

```sh
curl -fsSLO https://bespex.github.io/packages/be-spex-archive-keyring.deb
sudo apt install ./be-spex-archive-keyring.deb && sudo apt update
```

Then:

```sh
sudo apt install marq
```

Updates arrive with `sudo apt upgrade`.

### AppImage

Download `Marq_*_amd64.AppImage` from the [latest Marq release](https://github.com/bespex/Qiew/releases?q=marq-v),
make it executable (`chmod +x Marq_*_amd64.AppImage`) and start it.

Marq updates itself: it checks for a newer version and offers to replace the AppImage in place. That update
is built into Marq and does not use zsync, so tools that rely on AppImageUpdate cannot update it.

An AppImage has no menu entry of its own. To get one (and a file association), use an AppImage manager such
as [Gear Lever](https://flathub.org/apps/it.mijorus.gearlever),
[AppImageLauncher](https://github.com/TheAssassin/AppImageLauncher) or
[appimaged](https://github.com/probonopd/go-appimage). With APT you get both without extra tools.

### Other ways

Take the `.deb` from the same release and run `sudo apt install ./marq_*_amd64.deb`.

Requirements: Ubuntu 24.04+, Linux Mint 22+ or Debian 13+ (x86_64).

## Features

- **A page, not a source file** – headings, lists, tables, quotes and code blocks in a comfortable reading
  column; images next to the file are shown.
- **Mermaid diagrams in place** – ```` ```mermaid ```` blocks are drawn where they stand, following the colour
  scheme; a diagram with an error shows Mermaid's message. Where [Maiqe](../maiqe/README.md) is installed, a
  button on each diagram opens it there, to zoom, move and save it as SVG. Mermaid is part of Marq, draws offline
  and is only loaded for documents that have diagrams.
- **Formulas** – LaTeX between `$…$` in the text, and as a block between `$$…$$` or in a ```` ```math ````
  block, is set with KaTeX; a formula with an error shows its source in red. "$5 and $10" stays text. The HTML
  export carries formulas as MathML, which browsers show themselves.
- **Outline** – the headings as a table of contents in a side panel (Ctrl+Shift+O); a click jumps to the
  section, the section being read is marked. Pinned, the panel makes room beside the page and is open at the next
  start; otherwise it floats over the page. Drag its left edge to make it wider (a double click gives the default
  back).
- **Wide content** – the text keeps its reading column; tables, images and diagrams that do not fit break out of
  it, up to the window width. Ctrl+Shift+B switches the whole page to full width.
- **Links work** – links to other Markdown files open in place, at the heading they name (`notes.md#setup`);
  web links go to your browser, anchors jump within the document. Back (Alt+←, mouse button) returns to where
  you clicked, also after a jump within the document. `--anchor <id>` opens a file at a heading.
- **Page through a folder** – where there are several Markdown files side by side, the toolbar shows
  "‹ 3 / 12 ›"; the arrows or ←/→ go to the previous or next one, in alphabetical order.
- **Back and forward** – toolbar, context menu, Alt+←/→ or the mouse buttons take you back through the
  documents you followed.
- **Copy the source** – one click puts the Markdown itself on the clipboard.
- **Export as HTML** – the document as you see it, in one file with its images and the colour theme you
  chose: for readers without a Markdown viewer.
- **Live reload** – when another program changes the file (including atomic saves), Marq follows.
- **Search and colour themes** – Ctrl+F with match count; the eight colour themes of the be spex kit, or
  Automatic, the choice is kept.
- **Comments on blocks** – `<!-- @ai: … -->`, `<!-- @me: … -->` and `<!-- @you: … -->` before a block are
  instructions for an AI, notes to yourself and notes for others. Marq shows them as small speech bubbles in the margin,
  in the colour of their type; pointing at a mark shows its text, F8 jumps to the next one. Started with
  `--annotate`, a "+" in the margin of a block (or the + key while pointing at it) adds one – or, if the block
  has comments already, opens its last open one for changing; Ctrl+Alt+M always adds a new one. The card ticks,
  changes and deletes them; clicking a mark or a note's text changes that comment right away (cursor at the
  start; with the + key at the end).
- **Read-only** – the files shown are only read, never written. The one exception is a file opened with
  `--annotate`, and the Markdown files in the same folder: Marq may then write comments into them, and changes
  nothing but comment lines. Besides, Marq
  writes an export to a file you choose, and the AppImage replaces itself when you accept an update.

## Usage

- **Open a file:** drag it onto the window, pass it on the command line (`marq README.md`) or double-click
  it. Marq handles `.md` and `.markdown`. On first start it asks whether it should be your default viewer for
  Markdown, naming the app it would replace; later, run `marq --register-default` (uses `xdg-mime`; works on
  Cinnamon, KDE and GNOME). Answering no also means it will not ask again; to be asked once more, delete
  `~/.config/net.spex.marq/default-handler-declined`.
- **Toolbar:** back and, in a folder with several files, "‹ 3 / 12 ›" on the left; character and word count in the centre (a click there searches); on the right
  full width and outline, then copy and export, and at the edge the menu with colour theme and About.
- **Search:** Ctrl+F or a click on the count in the centre, then ↑/↓, Enter/Shift+Enter or F3; Esc closes.
- **Back and forward:** Alt+←/→, the mouse buttons, the toolbar or the context menu.
- **Previous and next file:** ←/→ (unless something there scrolls sideways) or the
  arrows in the toolbar. Paging does not add to the history of back and forward.

## Show Markdown from another app

`marq --stdin [--title <text>]` shows what another program sends over standard input, live and without a
file: an app that edits Markdown but does not render it (Tasqlet) gets a rendered preview beside it.

- **Protocol:** UTF-8 text, each document ended by a NUL byte (`\0`). Each complete document replaces the one
  shown, keeping the place on the page; several within 100 ms count as one, the last. When the input ends, the
  window closes (a document without its NUL at that point is dropped). Closing the window ends Marq: the sender
  then gets a broken pipe and should take that as "preview closed".
- **Window:** a process and window of its own, titled "<text> – Marq" (without `--title`: "Marq"). `--reuse`
  does not apply, and Marq does not ask to become the default viewer.
- **What stays:** outline, search, web links, anchors, Mermaid, formulas, copy the source, HTML export (named
  after the title). **What goes**, because it needs a file: paging through a folder, links to other Markdown
  files, relative images, dropping a file on the window. Marq writes nothing, not even a temporary file (unlike
  `marq -`, which keeps standard input as a file while the window is open).
- **Comments for the AI** (`--annotate --id <text>`, with `CODEDECK_SOCKET` in the environment): pointing at a
  block shows a bubble with an arrow in the margin; a click (or Ctrl+Alt+M, or +) opens a card below the block.
  The comment is not written anywhere: it is sent to the program that started Marq (CodeDeck) as one line of
  JSON with the block's Markdown source, and goes to the AI with your next prompt there. The note below the
  block says "sending…", "sent to CodeDeck" or "not sent" (with "Send again"); changing it sends it again,
  removing it tells CodeDeck to drop it. When a new version comes in, each note stays at its block as long as
  the block is still there (the same text or a close one), else it is shown dimmed at the top; nothing is sent
  again. Without a socket, or without `--id`, nothing is sent: the notes stay in the window, and the list in
  the bar at the foot copies them as Markdown. `marq --help` names `CODEDECK_SOCKET` at `--annotate`, so a
  program can find out whether Marq can do this.
- **Finding out whether Marq can do it:** `marq --help` lists `--stdin`. Like `--version` it ends without a
  window in every Marq; asking with `--stdin` itself would not do, since an older Marq ignores the option and
  opens an empty window.

```sh
(printf '# One\0'; sleep 1; printf '# Two\n\n- a\n- b\0'; sleep 2) | marq --stdin --title Test
# comments, with a listener that prints them:
socat UNIX-LISTEN:/tmp/t.sock,fork - &
(printf '# Title\n\nParagraph one.\0'; sleep 600) | CODEDECK_SOCKET=/tmp/t.sock marq --stdin --title T --annotate --id test1
```

## Build from source

Marq is part of the [Qiew](../../README.md) monorepo; see there for requirements, building and releasing.

```sh
npm install
npm run tauri --workspace apps/marq -- dev -- -- path/to/file.md
```

Built with Tauri 2, TypeScript, markdown-it and github-markdown-css. Layout: `src/main.ts` (rendering, drag &
drop, links), `src-tauri/src/lib.rs` (commands), `src-tauri/tauri.conf.json` (window, CSP, asset scope, file
association). Toolbar, search, colour themes, watcher and window handling come from the frame.

## License

MIT – see [LICENSE](../../LICENSE).
