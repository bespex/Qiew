# The Shoqe presentation format

A Shoqe presentation is one Markdown file, `<topic>.shoqe.md`, written in the syntax of
[Marp](https://marp.app): the same file plays in Shoqe, in Marp and in the Marp preview of VS Code,
and reads as a plain document on GitHub or in any editor. Images sit next to it, paths are relative
to the file. Shoqe only shows the file; it writes to it only to add a comment, when started with
`--annotate`.

## A complete example

````markdown
---
marp: true
title: Release 2.0
paginate: true
header: Release 2.0
footer: "**ACME** · March 2027"
---

<!-- _paginate: skip -->

# Release 2.0
## What changes for you

---

## Highlights

- **Faster start**: half the time
- Settings move into one file
- `config migrate` converts the old ones

<!-- Speaker note: mention the beta testers. -->

---

<!-- _class: section -->

# Migration

---

![bg left:40%](images/architecture.svg)

## Architecture

- the image fills the left 40 %, full height
- text, header and footer move aside

---

<!-- _class: columns 40/60 -->

## How a request flows

```mermaid
flowchart TD
  Client --> API --> Store
```

<!-- column -->

1. The client sends a request
2. The API checks it
3. The store answers

---

<!-- _class: lead -->

> Simple things should be simple.
````

## Slides

- Every horizontal rule starts a new slide: a line `---` (with an **empty line before it**, else the
  text above becomes a heading), `***` or `___`. Rules in code blocks, lists and quotes do not count.
- The front matter at the top is not a slide.
- A slide of headings only is shown as a title slide.

## Directives

Directives are HTML comments `<!-- key: value -->` anywhere in a slide (several lines in one comment
are fine), or keys in the front matter.

- Without `_`, a directive holds for its slide **and all following slides**.
- With `_` (`_class`, `_footer` …), it holds for its slide only.

| Directive | Effect |
|---|---|
| `paginate` | page number at the bottom right: `true` (show, count), `false` (hide, count), `hold` (show, do not count), `skip` (hide, do not count); default `false` |
| `header`, `footer` | one line of Markdown (bold, code, links, small images: `![h:24](logo.svg)`); `""` removes it |
| `class` | classes of the slide, separated by spaces (below) |
| `backgroundColor`, `color` | background and text colour (CSS colour); without `color` Shoqe picks a readable one |
| `backgroundImage` | `url(images/x.jpg)` or a CSS gradient; with `backgroundSize`, `backgroundPosition`, `backgroundRepeat` |

Front matter only (or a comment, for the whole file):

| Key | Effect |
|---|---|
| `marp: true` | turns on the Marp preview in VS Code; recommended |
| `size` | `16:9` (default, 1280 × 720), `4:3` (960 × 720), `16:10` (1280 × 800) |
| `title`, `author`, `date` | metadata |
| `lang` | language of the text, for hyphenation, e.g. `de` |
| `theme` | colours and form of the slides, in one line: a colour theme of the be spex kit (`paper`, `frost`, `ink`, `colorful`, `graphite`, `fjord`, `forest`, `moon`, `elegance`, `studio`, `terminal`) and/or a form, `line` (header and footer with hairlines) or `plain` (no decoration); e.g. `theme: fjord`, `theme: fjord line`, `theme: plain`. Without a colour theme the slides follow the viewer's; `shoqe` and `shoqe-line` still work; other names are ignored |

## Classes

| Class | Effect |
|---|---|
| `lead` | content centred: a key message, a quote |
| `invert` | the slide on the theme's inverted ground (light ↔ dark) |
| `section` | a chapter slide, numbered automatically |
| `columns` | heading over the full width, then columns split by `<!-- column -->`; widths as `columns 40/60` or `columns 30/30/40`, else equal |

## Images

| Syntax | Effect |
|---|---|
| `![Alt text](images/a.png)` | an image alone in a paragraph fills the room left, undistorted |
| `![w:300px](…)`, `![h:200px](…)` | a fixed size, in pixels of the 1280 × 720 slide |
| `![bg](…)` | background over the whole slide; `![bg contain](…)`, `fit`, `auto`, `50%` |
| `![bg left](…)`, `![bg right:40%](…)` | image on one side over the full height, content beside it; default half |

SVG, PNG, JPG, WebP and GIF. ```` ```mermaid ```` blocks are drawn as diagrams and fitted like
images. Formulas: `$…$` and `$$…$$` (KaTeX).

## Notes and comments

- Every other HTML comment is a speaker note; Shoqe does not show it.
- `<!-- @ai: … -->`, `<!-- @me: … -->`, `<!-- @you: … -->` are comments between the author and an
  assistant, as in Marq; they are neither notes nor directives. Shoqe shows them as marks beside their
  block; with `--annotate` they can be written, ticked and removed on the slide. A comment stands on
  its own line right before the block it is about and changes nothing on the slides.

## Writing good slides

- One idea per slide; a heading on every content slide (`##`).
- Up to six bullets of one line each. A slide that does not fit gets a smaller font, down to 70 %;
  beyond that it is cut off and Shoqe marks it in the window.
- Split long content over several slides rather than shrinking it.
- Diagrams and images beside text: `columns` or `![bg left:40%]`.
- No CSS: Shoqe designs the slides from a colour theme, the one `theme:` names or else the viewer's.
  Name one (`theme: fjord`) when the talk should look the same everywhere. Colour directives only
  where a slide needs to stand out.
