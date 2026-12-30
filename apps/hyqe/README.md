# Hyqe

**HTML pages, shown as pages – without starting a browser.**

Hyqe shows an HTML file the way a browser would – styles, scripts and images next to it included – but starts in a
blink and is nothing more than a viewer: a report, a dashboard or a prototype an AI assistant wrote. One click
switches to the (coloured) source.

say “HY-kuh” /ˈhaɪkə/ · part of [Qiew](../../README.md) and [be spex](https://bespex.github.io) – small, focused apps for Linux

## Install

### With APT (Debian, Ubuntu, Linux Mint)

Once, add the be spex repository:

```sh
curl -fsSLO https://bespex.github.io/packages/be-spex-archive-keyring.deb
sudo apt install ./be-spex-archive-keyring.deb && sudo apt update
```

Then:

```sh
sudo apt install hyqe
```

Updates arrive with `sudo apt upgrade`.

### AppImage

Download `Hyqe_*_amd64.AppImage` from the [latest Hyqe release](https://github.com/bespex/Qiew/releases?q=hyqe-v),
make it executable (`chmod +x Hyqe_*_amd64.AppImage`) and start it.

Hyqe updates itself: it checks for a newer version and offers to replace the AppImage in place. That update
is built into Hyqe and does not use zsync, so tools that rely on AppImageUpdate cannot update it.

An AppImage has no menu entry of its own. To get one (and a file association), use an AppImage manager such
as [Gear Lever](https://flathub.org/apps/it.mijorus.gearlever),
[AppImageLauncher](https://github.com/TheAssassin/AppImageLauncher) or
[appimaged](https://github.com/probonopd/go-appimage). With APT you get both without extra tools.

### Other ways

Take the `.deb` from the same release and run `sudo apt install ./hyqe_*_amd64.deb`.

Requirements: Ubuntu 24.04+, Linux Mint 22+ or Debian 13+ (x86_64).

## Features

- **A real page** – the file runs in a frame of its own origin, with JavaScript, the style sheets, scripts, fonts,
  images, sounds and videos that lie next to it (relative paths work), and `localStorage`.
- **Kept apart** – the page cannot reach the app, files outside its project folder or hidden files (except in the hidden folders the page itself lies in; without a project, a page lying directly in your home, downloads or `/tmp` gets only itself and its `page_files/` folder); web links open in your
  browser, never inside the viewer.
- **Source one click away** – the button in the toolbar (or Ctrl+U) shows the HTML with syntax colours; the
  line count and search work there too.
- **Live reload** – follows the file *and* every file the page loads (CSS, JS, images, also ones that appear
  later); F5 reloads by hand.
- **Colour theme** – the toolbars, the source view and the comment cards follow the colour theme chosen in the menu, as in every viewer; the page keeps its own colours.
- **Search in the page** – Ctrl+F finds text in the rendered page (the engine's own find), in the source with
  highlights and match count.
- **Comments on the page** – started with `--annotate` (as [CodeDeck](https://bespex.github.io/codedeck/) does),
  point at a paragraph, a button or a picture and press “+”: the comment goes into the file as
  `<!-- @ai: … -->` before that element, for an AI assistant (`@ai`), yourself (`@me`) or others (`@you`). The page
  looks exactly as before; nothing but the comment is written. Without `--annotate`, comments are only shown.

Like every Qiew viewer: read-only (comments with `--annotate` aside), one file at a time, Esc closes the window, live reload, copy, About box, the eight colour themes of the be spex kit, and the
question whether it should become the default viewer.

## Usage

- **Open a file:** drag it onto the window, `hyqe page.html` or double-click. Hyqe handles `.html` and `.htm`;
  on first start it asks whether it should become your default viewer for them – note that this replaces your
  browser for local HTML files, so answer with care (you are asked once, the answer is kept).
- **Source:** the `</>` button or Ctrl+U. `--line <n>` opens the source at that line.
- **Comments** (`hyqe page.html --annotate`): pointing at an element shows a line beside it and a “+”; “+” (key or
  click) opens a field below it, Ctrl+Enter saves. On an element with comments “+” opens its last open one for
  changing; Ctrl+Alt+M always adds a new one. Alt+↑ / Alt+↓ take the container around it instead (a card, a section)
  and back. The speech bubbles beside an element show its comments; point at them for the text, click to change it (cursor at
  the start; “+” puts it at the end). The card also ticks off, change or remove one. F8 / Shift+F8 jump from comment
  to comment. Only UTF-8 files take comments. Details: [KOMMENTARE.md](KOMMENTARE.md).
- **Not included:** printing, developer tools, downloads, forms that need a server.


## Try it

`example.html` next to `run.sh` shows the common cases:

```sh
apps/hyqe/run.sh apps/hyqe/example.html
```

## Working with CodeDeck

Hyqe stays a program of its own; [CodeDeck](https://github.com/bespex) uses it the way it uses any viewer. The
common part (`--line`, `--geometry`, standard input, `--reuse`) is described in the [Qiew README](../../README.md#working-with-codedeck).

## License

MIT – see [LICENSE](../../LICENSE).
