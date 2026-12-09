# Shoqe

**Presentations written in Markdown, shown slide by slide.**

Shoqe shows a presentation that is a Markdown file, in the format of [Marp](https://marp.app): slides
separated by `---`, directives in HTML comments. Without a theme or a line of CSS the slides come out
designed, from the colour theme you chose, and they scale to any window. The file still reads as a
document anywhere else, and it plays in Marp too. Shoqe follows the file while you or an assistant
write it.

> **Alpha.** Shoqe shows and steps through a presentation in its window and takes comments on its slides.
> Full screen, presenter remotes and a black screen come with the next releases.

say “shoke” /ʃoʊk/ · part of [Qiew](../../README.md) and [be spex](https://bespex.github.io) – small, focused apps for Linux

## Install

### With APT (Debian, Ubuntu, Linux Mint)

Once, add the be spex repository:

```sh
curl -fsSLO https://bespex.github.io/packages/be-spex-archive-keyring.deb
sudo apt install ./be-spex-archive-keyring.deb && sudo apt update
```

Then:

```sh
sudo apt install shoqe
```

Updates arrive with `sudo apt upgrade`.

### AppImage

Download `Shoqe_*_amd64.AppImage` from the [latest Shoqe release](https://github.com/bespex/Qiew/releases?q=shoqe-v),
make it executable (`chmod +x Shoqe_*_amd64.AppImage`) and start it.

Shoqe updates itself: it checks for a newer version and offers to replace the AppImage in place. That update
is built into Shoqe and does not use zsync, so tools that rely on AppImageUpdate cannot update it.

An AppImage has no menu entry of its own. To get one (and a file association), use an AppImage manager such
as [Gear Lever](https://flathub.org/apps/it.mijorus.gearlever),
[AppImageLauncher](https://github.com/TheAssassin/AppImageLauncher) or
[appimaged](https://github.com/probonopd/go-appimage). With APT you get both without extra tools.

### Other ways

Take the `.deb` from the same release and run `sudo apt install ./shoqe_*_amd64.deb`.

Requirements: Ubuntu 24.04+, Linux Mint 22+ or Debian 13+ (x86_64).

## The format

```markdown
---
marp: true
paginate: true
footer: "**ACME** · March 2027"
---

# Release 2.0
## What changes for you

---

## Highlights

- **Faster start**: half the time
- Settings move into one file

---

<!-- _class: columns 40/60 -->

## How it works

![Architecture](images/architecture.svg)

<!-- column -->

1. The client sends a request
2. The API answers
```

`shoqe --format` prints the whole description: slides, directives (`paginate`, `header`, `footer`, `class`,
colours and backgrounds, each for one slide with `_` or for all that follow), classes (`lead`, `invert`,
`section`, `columns`), images (`![bg left:40%](…)`, `![w:300px](…)`), speaker notes and tips for good slides.
It is written for people and for assistants alike: an assistant that runs it writes presentations that play
as intended. The same text is in [`FORMAT.md`](FORMAT.md).

Files end in `.shoqe.md` (or `.shoqe`), so editors and GitHub treat them as Markdown; Shoqe also plays any other
Markdown file it is given, Marp presentations included.

## Features

- **Marp's format** – where Marp has a way to write something, Shoqe uses it with the same meaning. Its own
  additions (columns, chapter slides) are classes and comments that Marp passes over.
- **Designed from a colour theme** – an accent line, header and footer as a slightly darker band, a tinted
  title slide, numbered chapter slides. The colours come from one of the eight colour themes of the be spex kit:
  the one the presentation names by the name the menu shows, in English or German (`theme: amber`, `theme: Bernstein`;
  the kit's id such as `elegance` works too), else the viewer's, so a talk can look the same everywhere.
  Colorful shows its four colours in turn instead of one accent. `line` uses hairlines instead of bands
  (`theme: fjord line`), `plain` no decoration. Colours a presentation sets win; without a text colour Shoqe
  picks a readable one.
- **Try a design, then keep it** – the menu Slide Design in the toolbar sets theme and form of the slides for this
  file, without touching it (a dot on the button says so); toolbar and stage keep the viewer's theme. Write into
  Presentation puts the choice into the file as its `theme:` line, the only line Shoqe changes.
- **Same on every screen** – the window opens wide, centred on the screen with a tenth of it free on every side
  (CodeDeck leaves the place to Shoqe); a slide has a fixed size (1280 × 720, as in Marp) and is scaled to the window.
  A slide with too much on it gets a smaller font, down to 70 %; beyond that the window marks it.
- **Images and diagrams** – paths relative to the file, also `../`; ```` ```mermaid ```` blocks drawn like in Marq
  and Maiqe (a button opens the diagram in Maiqe); formulas with KaTeX. A missing image shows its path.
- **Live reload** – follows the file and stays on the slide you are looking at.
- **Slides at a glance** – Ctrl+Shift+O (or the button in the toolbar) shows all slides as small pictures at the
  right edge, the one shown marked; a click shows another. Pinned, the panel stays open and the slide makes room;
  drag its left edge for the size of the pictures (a double click gives the default back).
- **Present** – full screen with a presenter's keys, black screen, no screensaver; the audience never sees comments
  or hints.
- **Links to your notes** – a link to a Markdown file beside the presentation (`[Details](notes.md#setup)`, also in
  header and footer) opens it in Marq at that heading, in a window of its own; without Marq, and for other files
  (PDF, images), in the program your desktop opens them with. Web links go to your browser. Programs are never
  started.
- **Comments for an assistant** – with `--annotate`, as in Marq: point at a block and click the "+" in the slide's
  margin (or Ctrl+Alt+M), pick `@ai`, `@me` or `@you`, write, Ctrl+Enter. Shoqe writes `<!-- @ai: … -->` before the
  block and changes nothing else; the slides stay as they were. Marks in the margin show the comments, F7 goes to the
  next one across the slides, a click ticks, changes or removes it.

Like every Qiew viewer: read-only, one file at a time, copy the source, the eight colour themes of the be spex kit, About box, and the
question whether it should become the default viewer for `.shoqe.md`.

## Usage

- **Open a file:** drag it onto the window, `shoqe talk.shoqe.md`, or double-click. `--line <n>` shows the slide
  that line belongs to.
- **Keys:** → , Space, Enter, Page Down next slide; ← , Backspace, Page Up previous slide; Home, End first and last
  slide; digits and Enter go to that slide; Alt+↓ / Alt+↑ next / previous chapter slide (class `section`); Ctrl+Shift+O the slides in the side panel; F7 /
  Shift+F7 next / previous comment; with `--annotate` "+" or Ctrl+Alt+M a comment on the block under the pointer.
- **Presenting:** F5 or F11 (or the button in the toolbar) switch to full screen and back; Esc leaves it. In full
  screen the slide fills the screen, the mouse wheel and a click go on, the pointer hides after two seconds, and
  the screensaver waits. Comments, hints and buttons are never shown there. B or `.` black the screen and bring it
  back, as presenters send them; any key that moves brings it back without moving.

## Try it

`example.shoqe.md` next to `run.sh` shows the slide kinds:

```sh
apps/shoqe/run.sh apps/shoqe/example.shoqe.md
```

## Working with CodeDeck

Shoqe stays a program of its own; [CodeDeck](https://github.com/bespex) uses it the way it uses any viewer. With
`--line` it shows the slide an assistant is writing. The common part (`--line`, `--geometry`, standard input,
`--reuse`) is described in the [Qiew README](../../README.md#working-with-codedeck). With `--annotate` you comment on
the slides for the assistant (`<!-- @ai: … -->`), the same way and in the same format as in Marq.

## License

MIT – see [LICENSE](../../LICENSE). Diagrams are drawn by [Mermaid](https://mermaid.js.org) (MIT), formulas by
[KaTeX](https://katex.org) (MIT). The format follows [Marp](https://marp.app) (MIT).
