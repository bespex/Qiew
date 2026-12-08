# Shoqe: Konzept

Stand 2026-12-08. **Abgestimmt, im Bau.** Die Entscheidungen stehen in Abschnitt 6, die Etappen in
`ROADMAP.md` im Hauptordner. Shoqe zeigt Präsentationen, die als Markdown-Text
geschrieben sind, und spielt sie ab: Folie für Folie, im Fenster oder im Vollbild. Shoqe ist ein Viewer wie die anderen
Qiew-Apps: Es liest nur, folgt der Datei und schreibt nie hinein. Einzige Ausnahme sind Kommentarzeilen mit
`--annotate`, genau wie in Marq. Was danach entschieden ist, wandert in die
README und in eine `KOMMENTARE.md` dieser App.

Vorbilder in der Suite: **Marq** (Markdown-Pipeline, Bilder, Kommentare) und **Maiqe** (Zeichenfläche, die mit dem Fenster
skaliert, Mermaid). Gemeinsame Regeln: `README.md` (Kommandozeile, Werkzeugleiste), `docs/BEDIENKONZEPT.md` (Tasten,
Gesten), `docs/ANNOTATE.md` (Freigaben).

---

## 1. Format und Syntax

### Grundsatz

Eine Shoqe-Datei ist **gewöhnliches Markdown**. Ohne Shoqe liest sie sich wie ein Dokument: auf GitHub, in jedem Editor
und in Marq. Folien werden durch `---` getrennt. Alles Weitere steht im Front Matter oder in HTML-Kommentaren. Beides
zeigt GitHub nicht an (das Front Matter als kleine Tabelle), und im Rohtext steht es am Rand der Folie, nicht im Text.

### Dateiendung: `.shoqe.md`

| | `.shoqe.md` (Vorschlag) | `.shoqe` |
|---|---|---|
| Editor, GitHub | Markdown-Hervorhebung und Vorschau ohne weiteres Zutun | Klartext, ohne Hervorhebung |
| Marq | blättert hinein und zeigt die Datei als Dokument | sieht sie nicht |
| Linux-Zuordnung | eigener MIME-Typ über das längere Glob-Muster (s. u.) | eigener MIME-Typ, einfach |

Empfehlung: `.shoqe.md`. Zusätzlich wird `.shoqe` erkannt (gleicher MIME-Typ). Shoqe öffnet auch jede andere `.md`-Datei,
die man ihm gibt (Ablegen, „Öffnen mit“). Sie wird dann an `---` in Folien geteilt.

### Aufbau einer Datei

````markdown
---
shoqe: 1
title: Qiew – ein Viewer je Dateityp
author: Bert Speckels
date: 8. Dezember 2026
aspect: 16:9
lang: de
header: Qiew Suite
footer: "{author} | {title} | {n} / {total}"
---

# Qiew
## Ein Viewer je Dateityp

---

## Warum kleine Viewer?

- starten sofort
- tun eine Sache
- schreiben nie in die Datei

---

<!-- layout: image-left 45 -->

## Aufbau

![Schichten der Suite](bilder/schichten.svg)

- **Rahmen**: Werkzeugleiste, Farbschemata, Suche
- **App**: Parser und Darstellung

---

<!-- layout: columns 40/60 -->
<!-- footer: none -->

## Datenfluss

```mermaid
flowchart TD
  Datei --> Parser --> Folien
```

<!-- column -->

1. Datei lesen
2. In Folien teilen
3. Darstellen und skalieren
````

### Folien trennen

- Eine Zeile, die nur `---` enthält, beginnt eine neue Folie. Wie in Markdown üblich steht davor eine **Leerzeile**.
  Ohne sie wäre `Text` ↵ `---` eine Setext-Überschrift, und so bleibt es auch.
- Das Front Matter am Dateianfang ist keine Folie.
- `***` und `___` bleiben gewöhnliche Trennlinien **innerhalb** einer Folie.
- In Codeblöcken zählt `---` nicht. Das ergibt sich von selbst, weil auf Token-Ebene getrennt wird (Abschnitt 3).

### Front Matter (optional)

Flache Liste `schlüssel: wert`, Werte wahlweise in Anführungszeichen. Kein vollständiges YAML: Verschachtelung und Listen
braucht das Format nicht.

| Schlüssel | Bedeutung | Vorgabe |
|---|---|---|
| `shoqe` | Version des Formats; macht die Datei auch ohne Endung als Präsentation erkennbar | `1` |
| `title`, `author`, `date` | für Platzhalter, Fenstertitel und die Übersicht | Dateiname, leer |
| `aspect` | `16:9`, `16:10` oder `4:3` | `16:9` |
| `lang` | Sprache, für die Silbentrennung | Systemsprache |
| `header` | Kopfzeile aller Folien | leer |
| `footer` | Fußzeile aller Folien | `{n} / {total}` rechts |

**Kopf- und Fußzeile** haben drei Felder (links, Mitte, rechts), getrennt durch ` | `. Ein Wert ohne ` | ` steht links.
`\|` ist ein wörtlicher Strich. Erlaubt sind Inline-Markdown (fett, Code, Link) und die Platzhalter `{title}`,
`{author}`, `{date}`, `{n}` (Nummer der Folie) und `{total}` (Zahl der Folien).

### Anweisungen für eine Folie

HTML-Kommentare **am Anfang der Folie**, vor dem ersten Inhalt, je einer pro Zeile:

| Anweisung | Wirkung |
|---|---|
| `<!-- layout: <name> [aufteilung] -->` | Layout dieser Folie (Tabelle unten) |
| `<!-- header: <text> -->`, `<!-- header: none -->` | Kopfzeile nur für diese Folie ersetzen oder weglassen |
| `<!-- footer: <text> -->`, `<!-- footer: none -->` | dasselbe für die Fußzeile |
| `<!-- column -->` | im Layout `columns`: hier beginnt die nächste Spalte (steht im Text, nicht am Anfang) |

- Anweisungen beginnen nie mit `@`. So sind sie sicher von Kommentaren (`<!-- @ai: … -->`) zu unterscheiden.
- Unbekannte Schlüssel oder Werte: Die Folie wird normal gezeigt. Im Fenster erscheint eine dezente Marke „unbekannte
  Anweisung: …“, im Vollbild nichts.

### Layouts

| Name | Aussehen | Markup im Text |
|---|---|---|
| `default` | Überschrift oben, Inhalt darunter | keines |
| `title` | alles zentriert, groß; ohne Kopf- und Fußzeile | keines |
| `section` | Zwischentitel, zentriert; Alt+↑/↓ springt von einem zum nächsten | keines |
| `center` | Inhalt mittig, z. B. ein Zitat oder eine Kernaussage | keines |
| `columns [40/60]` | Überschrift über die ganze Breite, darunter Spalten; auch drei (`30/30/40`) | `<!-- column -->` zwischen den Spalten |
| `image-left [45]`, `image-right [45]` | erstes Bild oder Diagramm der Folie in einer eigenen Spalte über die volle Höhe, Überschrift und Text daneben; die Zahl ist die Breite des Bildes in Prozent | keines |

**Ohne `layout`** gilt `default`. Besteht eine Folie nur aus Überschriften, wird sie wie `title` gezeigt. So kommen
Titel- und Kapitelfolien ganz ohne Anweisung aus.

### Bilder und Diagramme

- `![Alt-Text](bilder/a.svg)`: Der Pfad ist relativ zur Präsentationsdatei, auch mit `../`. Absolute Pfade (`/…`) und
  `https:` gehen ebenfalls. Gezeigt werden SVG, PNG, JPG, WebP und GIF.
- Ein Bild füllt seinen Platz, ohne verzerrt zu werden: Es wird so groß wie möglich, ohne über den Rand der Folie oder
  seiner Spalte hinauszugehen. Größenangaben im Text braucht es für Version 1 nicht.
- ```` ```mermaid ````-Blöcke werden mit derselben Zeichnung wie in Marq und Maiqe gezeichnet (`@qiew/frame/mermaid`)
  und wie Bilder eingepasst. Im Fenster öffnet ein Knopf am Diagramm die Datei in Maiqe, an genau diesem Diagramm.
- `<picture>` mit eigenem Bild für das dunkle Schema geht wie in Marq.
- Ein fehlendes Bild zeigt einen Rahmen mit dem Pfad, damit man es bemerkt.

### Was im Format absichtlich fehlt

Übergänge, Animationen, Folien-CSS im Text, Positionsangaben in Pixeln. Was Version 1 nicht hat, aber vorgesehen ist,
steht in Abschnitt 5.

---

## 2. Einordnung in die Qiew Suite

### Was Shoqe übernimmt (gleich wie Marq und Maiqe)

- **Kommandozeile** aus `crates/frame/launch`: `shoqe [<datei> | -] [--line <n>] [--geometry …] [--reuse] [--annotate]`,
  `--help`, `--version`, `--register-default`. `--line <n>` zeigt die Folie, in der die Zeile steht. Damit kann CodeDeck
  zur Folie springen, an der die KI gerade schreibt.
- **Fenster**: Öffnen durch Ablegen, Doppelklick und `--reuse`. Live-Reload, Farbschemata (`views`), About, Frage nach
  dem Standardprogramm, AppImage-Update, Kopieren des Quelltexts, Hilfe mit `?`. Esc schließt zuerst, was offen ist
  (Hilfe, Karte), dann den Vollbildmodus, zuletzt das Fenster.
- **Werkzeugleiste** nach der Suite-Regel: links „‹ 3 / 12 ›“ (dieselbe Steuerung wie beim Blättern durch einen Ordner
  in Marq, hier für die Folien), in der Mitte der Titel der Folie, rechts die Miniaturleiste und Vollbild, dann Kopieren, am Rand
  das Menü. Im Vollbild ist die Leiste ausgeblendet.
- **Kommentare** mit `--annotate` wie in Marq (Abschnitt 4 und unten).
- **Sicherheit** wie Marq: DOMPurify über dem gerenderten HTML, strenge CSP, Mermaid mit `securityLevel: strict`, keine
  Skripte aus der Datei. Bilder kommen über das Asset-Protokoll; freigegeben werden nur die Bilddateien, die die
  Präsentation nennt (Abschnitt 3).

### Was aus Marq in den Rahmen wandert (Voraussetzung, Etappe E1)

Shoqe braucht zwei Teile, die heute nur in Marq liegen. Statt sie zu kopieren, wandern sie in den Rahmen. Marq nutzt sie
danach von dort.

| Teil | heute | danach |
|---|---|---|
| Markdown-Pipeline: markdown-it mit `data-line`, Mermaid-Platzhalter, Formeln (`math.ts`), Auflösen relativer Bildpfade (`joinPath`, `srcset`), DOMPurify | `apps/marq/src/main.ts`, `math.ts` | `packages/frame/src/markdown.ts` (+ `math.ts`) |
| Kommentar-Kern: `annotate.ts` (reine Funktionen, Zusicherungen Z1–Z8 mit Tests), `notes.ts` (Marken), `write.ts` | `apps/marq/src/` | `packages/frame/src/md-annotate/` |
| Schreiben: `annotate.rs` (`allowed`, `read_document`, `save_annotated`) | `apps/marq/src-tauri/src/` | `crates/frame/src/md_annotate.rs`, die App gibt nur an, welche Dateien beschreibbar sind |
| Kommentarbedienung `annotate-ui.ts` | Marq | bleibt je App. Sie legt fest, *wo* Knopf und Karten stehen, und das ist auf einer skalierten Folie anders als auf einer Seite |

**Regel (F8):** Die gemeinsamen Teile bleiben einheitlich. Shoqe bekommt darin keine eigenen Schalter, Sonderfälle oder
Abzweigungen. Alles Folienspezifische (Teilen in Folien, Anweisungen, Spalten, Layouts, Skalierung, Bedienung der
Kommentare auf der Folie) liegt in `apps/shoqe` und baut auf dem auf, was die Pipeline liefert. Eine Änderung an den
gemeinsamen Teilen muss auch für Marq sinnvoll sein und gilt dann für beide.

Prüfung: Marqs Tests bleiben grün, und Marq verhält sich unverändert (Patch-Release von Marq).

### Was anders ist als in Marq

| | Marq | Shoqe |
|---|---|---|
| Ansicht | eine Seite, die man scrollt | eine Folie fester Größe, die mit dem Fenster skaliert; kein Scrollen |
| ←/→ | voriges/nächstes Dokument im Ordner | vorige/nächste Folie (das erwartet man von einer Präsentation); das Blättern durch Dateien entfällt |
| Alt+←/→ | zurück/vor durch geöffnete Links | entfällt in Version 1 (Links auf andere Präsentationen sind selten) |
| Alt+↑/↓ | nächste/vorige Überschrift | nächste/vorige Kapitelfolie (`section`) |
| Strg+Umschalt+O | Gliederung | Miniaturleiste (beides nutzt die Seitenleiste des Rahmens) |
| Farbschema | wählt der Nutzer | wählt der Nutzer; eine Präsentation legt keines fest (F4) |
| Kommentare im Vollbild | – | unsichtbar: Beim Vortrag sieht das Publikum keine Marken |

### Tasten (Vorschlag, gehört in `packages/frame/src/keys.ts`)

| Taste | Wirkung | Herkunft |
|---|---|---|
| →, Leertaste, Bild↓, Enter | nächste Folie | Präsentationsprogramme, Presenter (Fernbedienungen senden Bild↑/↓) |
| ←, Rücktaste, Bild↑ | vorige Folie | ebenso |
| Pos1 / Ende | erste / letzte Folie | |
| Ziffern, dann Enter | zu Folie n | LibreOffice Impress, PowerPoint |
| F5, F11 | Vollbild ein/aus | F5 senden auch Presenter |
| Strg+Umschalt+O | Miniaturleiste ein/aus | wie Marqs Gliederung |
| Alt+↑ / Alt+↓ | vorige / nächste Kapitelfolie | BEDIENKONZEPT („mit Alt senkrecht innerhalb“) |
| F7 / Umschalt+F7 | nächster / voriger Kommentar | wie Marq |
| Strg+Alt+M | Kommentar | wie Marq |
| B, `.` | Bild schwarz und wieder zurück | Presenter senden das; **Ausnahme** von „keine Einzelbuchstaben“ (F6) |
| Mausrad, Klick auf die Folie | nur im Vollbild: weiter/zurück bzw. weiter (nicht auf Links und Knöpfen) | |

---

## 3. Technische Architektur und Datenfluss

### Aufbau der App (wie Marq und Maiqe)

```
apps/shoqe/
  index.html
  src/main.ts          Öffnen, Live-Reload, Werkzeugleiste, Zusammenbau
  src/deck.ts          reine Funktionen: Text → Deck (Front Matter, Folien, Anweisungen, Spalten); Tests
  src/frontmatter.ts   flaches Front Matter lesen, Platzhalter einsetzen; Tests
  src/slides.ts        Deck → DOM der Folien (Layouts, Kopf/Fuß, Bilder, Mermaid)
  src/stage.ts         Skalieren, Einpassen, Überlauf, Vollbild, Schwarzbild
  src/nav.ts           aktuelle Folie, Tasten, Sprung zu Zeile n
  src/thumbs.ts        Miniaturen der Folien in der Seitenleiste des Rahmens
  src/annotate-ui.ts   Kommentarbedienung auf der skalierten Folie
  src/styles.css       Fenster; src/slide.css: Folien, je Farbschema
  src-tauri/src/lib.rs AppInfo, open_file, resolve_assets, Fenster
  src-tauri/shoqe.xml  MIME-Typ; shoqe.desktop; tauri.conf.json; icons/
  example.shoqe.md, test/fixtures/, release-notes/
```

### Datenfluss

1. **Lesen (Rust):** `open_file` macht den Pfad kanonisch und liest den Text in jeder Kodierung (`frame::text`).
   Es startet den Watcher (`frame::viewer`) und meldet `annotate` und `writable` wie Marq. Live-Reload kommt als
   `file-changed`.
2. **Front Matter abtrennen** (`frontmatter.ts`): Die Zeilen werden gezählt, damit die Zeilennummern der Folien die der
   Datei bleiben.
3. **Einmal parsen, auf Token-Ebene teilen** (`deck.ts`): markdown-it parst den ganzen Text einmal. Eine Folie endet an
   einem `hr`-Token, dessen Quellzeile genau `---` ist. Das bringt drei Dinge von selbst mit: `---` in Codeblöcken zählt
   nicht, Setext-Überschriften bleiben Überschriften, und jedes Token behält seine echte Zeilennummer (`tok.map`). Das
   brauchen `--line` und die Kommentare.
4. **Anweisungen herausziehen:** `html_block`-Tokens am Anfang einer Folie, die einer bekannten Anweisung entsprechen,
   werden zu `Slide.layout`, `header` und `footer` und nicht mitgerendert. `<!-- column -->` teilt die Tokens der Folie
   in Spalten. Bei `image-*` wandert das erste Bild bzw. Diagramm in die Bildspalte.
5. **Rendern** je Folie und Bereich mit `md.renderer.render(tokens, …)` (Pipeline aus dem Rahmen), dann DOMPurify.
   Ergebnis: `.slide > header, .slide-body > .col…, footer`. **Alle Folien liegen im DOM**, sichtbar ist nur die
   aktuelle. Damit sind Miniaturen, Sprünge und später die Suche einfach. Bei üblichen Größen (unter 200 Folien) ist das
   schnell genug; Bilder lädt der Browser ohnehin erst bei Bedarf (`loading="lazy"`).
6. **Pfade auflösen (Rust):** Das Frontend sammelt die Bildpfade und gibt sie an `resolve_assets(dir, paths)`. Das Backend
   löst relativ zum Ordner der Datei auf, macht die Pfade kanonisch und gibt **jede Datei einzeln** im Asset-Scope frei,
   nur für Bildendungen. Es antwortet mit Adresse oder „fehlt“. Das ist besser als in Marq, das den Ordner freigibt:
   `../bilder/x.png` geht dort nicht, und ein Ordner gibt mehr frei als nötig.
7. **Mermaid** zeichnet danach, asynchron und nur, wenn es Diagramme gibt (wie Marq: `lastGood`, Fehlermeldung am
   Diagramm, neu zeichnen beim Wechsel zwischen hell und dunkel).
8. **Skalieren und einpassen** (`stage.ts`, unten).
9. **Live-Reload:** Das Deck wird neu gebaut. Die angezeigte Folie bleibt dieselbe: über ihre Überschrift wiedererkannt,
   sonst über ihre Nummer. Später blitzt eine geänderte Folie kurz auf (Baustein „Aufblitzen“ aus dem Bedienkonzept).

### Skalierung

- Jede Folie hat eine **feste logische Größe**: 1600 × 900 bei 16:9, 1440 × 900 bei 16:10, 1200 × 900 bei 4:3. Alles darin
  ist in diesen Pixeln gesetzt (Grundschrift etwa 36 px, `h1` 72 px, `h2` 54 px, Code 28 px). Eine Folie sieht deshalb
  auf jedem Bildschirm und Beamer **gleich** aus, nur größer oder kleiner.
- `stage.ts` berechnet `s = min(Breite / 1600, Höhe / 900)` des verfügbaren Platzes (ResizeObserver) und skaliert die
  Folie zentriert, mit Rand in der Hintergrundfarbe. Im Fenster ist der Platz unter der Werkzeugleiste, im Vollbild der
  ganze Bildschirm.
- **Wie skaliert wird:** gebaut ist `transform: scale()` auf dem ganzen Deck (`stage.ts`). In WebKitGTK ist der Text
  damit in allen Größen scharf, und die Folien behalten ihre logischen Maße, was das Messen des Überlaufs einfach
  macht. Für die Kommentarebene (E6) ist zu bedenken, dass `getBoundingClientRect` die skalierten Maße liefert.
- **Überlauf:** Passt der Inhalt nicht in die Folie, wird die Schrift dieser Folie schrittweise verkleinert, bis auf
  70 %. Reicht das nicht, wird der Rest abgeschnitten, und im Fenster erscheint eine Marke „Folie läuft über“. So bemerkt
  der Autor, ob Mensch oder KI, das Problem schon beim Schreiben (Live-Reload) und nicht erst beim Vortrag.

### Linux und Desktop

- **MIME-Typ** (`shoqe.xml`, über `AppInfo.mime_definition` wie bei Maiqe):

  ```xml
  <mime-type type="text/x-shoqe">
    <comment>Shoqe presentation</comment>
    <comment xml:lang="de">Shoqe-Präsentation</comment>
    <sub-class-of type="text/markdown"/>
    <glob pattern="*.shoqe.md" weight="60"/>
    <glob pattern="*.shoqe"/>
  </mime-type>
  ```

  Das längere Muster mit höherem Gewicht schlägt `*.md`. Weil der Typ von `text/markdown` abgeleitet ist, bieten die
  Dateimanager unter „Öffnen mit“ auch Marq und jeden Editor an.
- **Desktop-Eintrag** `shoqe.desktop` wie bei Marq (`MimeType=text/x-shoqe;`, `Categories=Office;Presentation;Viewer;`),
  `fileAssociations` in `tauri.conf.json`, `AppInfo` mit `extensions: [".shoqe.md", ".shoqe"]`, `open_with:
  ["text/markdown"]`. Damit bietet sich Shoqe auch für einfache `.md`-Dateien an, ohne sie zu übernehmen.
- **Vollbild** über die Fenster-API von Tauri (Capability `core:window:allow-set-fullscreen`), auf dem Bildschirm, auf dem
  das Fenster steht. Nach zwei Sekunden ohne Bewegung verschwindet der Mauszeiger.
- **Bildschirmschoner** im Vollbild unterdrücken (`org.freedesktop.ScreenSaver.Inhibit`): klein, aber beim Vortrag
  wichtig. Gehört zu Version 1 (F9).
- **Suite:** Tag `shoqe-v*` in `release.yml`, Paket in `qiew` und `qiew-setup`, Zeile in der Tabelle der Qiew-README,
  Bildschirmfotos über `tools/screenshots`.

### Kommentieren (`--annotate`) im Einzelnen

- **Format und Schreiben wie Marq:** `<!-- @ai: … -->`, `@me`, `@you`, `#erledigt`, vor dem Block. Es gelten dieselben
  Zusicherungen Z1–Z8 und dieselbe Freigabe (die genannte Datei, dazu die Präsentations- und Markdown-Dateien im selben
  Ordner).
- **Zusätzliche Zusicherung Z9:** Ein Kommentar ändert weder die Aufteilung in Folien noch ihre Anweisungen noch die
  Spalte eines Blocks. Test: Für jeden Block jeder Testpräsentation einen Kommentar einfügen und das Deck ohne Kommentare
  vergleichen. Die Anweisungen sind für den Kommentar-Kern fremde Kommentare (Z5) und bleiben deshalb unberührt.
- **Anker:** Blöcke der Folie wie in Marq. Ein Kommentar zur ganzen Folie steht vor ihrem ersten Block, hinter den
  Anweisungen, und gilt dann der Überschrift. Das genügt, eine eigene Art „Folienkommentar“ braucht es nicht.
- **Ort der Bedienung:** Randknopf, Marken und Karten liegen auf einer Ebene **über** der skalierten Folie, links im Rand
  neben dem Block. Den Rand gibt es im Fenster ohnehin, wenn das Seitenverhältnis nicht genau passt. Mit `--annotate`
  hält die Bühne links mindestens 32 px frei.
- **Ohne `--annotate`** werden vorhandene Kommentare dezent gezeigt, wie in Marq. **Im Vollbild** sind sie nie zu sehen.

---

## 4. Etappen (Vorschlag)

| Etappe | Ziel | Prüfung |
|---|---|---|
| **E1 Rahmen vorbereiten** | Markdown-Pipeline und Kommentar-Kern aus Marq im Rahmen | Marqs Tests grün, Marq von Hand unverändert, `npm run check` grün |
| **E2 Gerüst** | `apps/shoqe` startet, öffnet eine Datei, folgt ihr, MIME und Desktop-Eintrag | `shoqe example.shoqe.md`, Doppelklick im Dateimanager öffnet Shoqe |
| **E3 Format und Darstellung** | `deck.ts` mit Tests, Layouts, Kopf- und Fußzeile, Bilder, Mermaid, Skalierung, Überlauf | Beispiel und Testpräsentationen sehen bei 1280 × 720, 1920 × 1080 und 4:3 gleich aus |
| **E4 Seitenleiste** | Hülle von Marqs Gliederung (öffnen, anheften, merken) als Baustein im Rahmen; den Inhalt liefert die App | Marqs Gliederung unverändert, aber aus dem Rahmen |
| **E5 Abspielen** | Tasten, Miniaturleiste, Vollbild, Schwarzbild, Live-Reload behält die Folie, `--line` | Vortrag mit Presenter durchspielen |
| **E6 Kommentieren** | `--annotate` wie Marq, Z9 | Tests Z1–Z9; von Hand wie die Prüfliste in `docs/ANNOTATE.md` |
| **E7 Veröffentlichen** | README, `--help`, Bildschirmfotos, Release 0.1.0 | Tag `shoqe-v0.1.0` baut `.deb` und AppImage |

---

## 5. Umfang von Version 1 und später

**Version 1 (0.1.0):** alles aus Abschnitt 1 und den Etappen E1–E7, dazu das Unterdrücken des Bildschirmschoners im
Vollbild. Formeln (KaTeX) und Syntaxfarben in Codeblöcken
kommen mit der gemeinsamen Pipeline ohne Mehraufwand mit.

**Später, nach Nutzen geordnet:**

1. **Sprechernotizen und Referentenansicht:** zweites Fenster auf dem Laptop mit aktueller und nächster Folie, Notizen
   und Uhr; die Folien laufen auf dem Beamer. Die Schreibweise der Notizen ist noch nicht festgelegt (F10, Idee in
   `IDEAS.md`).
2. **Export** als PDF (eine Folie je Seite) und als eigenständiges HTML, wie Marqs Export, mit eingebetteten Bildern.
3. **Suche** (Strg+F) über alle Folien, springt zur Folie mit dem Treffer.
4. **Mermaid-Dateien als Bild:** `![](ablauf.mmd)` zeichnet die Datei, damit Diagramme mit Maiqe geteilt werden können.
5. **Aufblitzen** der Folie, die sich beim Live-Reload geändert hat; Bilder neu laden, wenn sich die Bilddatei ändert.
6. **Schrittweises Aufdecken** von Listenpunkten (`<!-- reveal: list -->`).
7. **Hintergrundbild** über die ganze Folie (`layout: image-full`), Bildgröße im Alt-Text (`![Plan|60%](…)`).
8. **Eigenes Aussehen je Präsentation** (`style: deck.css` im Front Matter, nur CSS).
9. **Teilen an Überschriften** statt an `---`, für einfache Markdown-Dateien ohne Trennlinien.

---

## 6. Entscheidungen und offene Fragen

### Entschieden (2026-12-08)

- **F1 Repository:** Shoqe lebt nur im Monorepo, in `apps/shoqe`, wie alle Qiew-Programme. Ein eigenes Repository gibt es
  nicht. Das versehentlich angelegte `bespex/Shoqe` wird gelöscht.
- **F2 Endung:** `.shoqe.md`, daneben `.shoqe`. Einfache `.md`-Dateien spielt Shoqe ab, wenn man sie ihm gibt.
- **F3 Anweisungen:** HTML-Kommentare, Spaltenwechsel mit `<!-- column -->`.
- **F4 Farbschema:** Es gilt immer das Schema des Nutzers. Eine Präsentation legt keines fest.
- **F5 Folie:** Logische Größe 1600 × 900, Grundschrift 36 px, Vorgabe 16:9.
- **F8 Umbau in Marq:** Ja, unter einer Bedingung: Pipeline und Kommentar-Kern bleiben **gemeinsam und einheitlich**.
  Shoqe bekommt darin keine eigenen Schalter, Sonderfälle oder Abzweigungen. Alles, was nur Folien betrifft (Teilen in
  Folien, Anweisungen, Spalten, Layouts, Skalierung), liegt in Shoqe und arbeitet auf dem, was die gemeinsame Pipeline
  liefert (Tokens, gerendertes HTML). Braucht Shoqe dort doch eine Änderung, muss sie auch für Marq sinnvoll sein und
  gilt dann für beide. Sonst bleibt sie draußen. Siehe die Regel in Abschnitt 2.
- **F9 Umfang von Version 1:** Den Bildschirmschoner im Vollbild unterdrückt schon 0.1.0. Der PDF-Export kommt später.
- **F11 Aussprache:** wie englisch „choke“, aber mit weichem Anfang wie in „shoe“: /ʃoʊk/.
- **F6 Schwarzbild auf B und `.`:** Ausnahme von „keine Einzelbuchstaben“, weil Presenter diese Tasten senden. Die
  Ausnahme gilt nur in Shoqe und steht in der Hilfe.
- **F7 Übersicht:** eine anheftbare Leiste mit Miniaturen am Rand, kein Raster. Dafür wandert vorher nur die **Hülle** von Marqs Gliederung als
  „Seitenleiste“ in den Rahmen (Etappe E4); die Miniaturen liefert Shoqe. Der größere Ausbau zum „Navigationsfeld im
  Rahmen“ (Zähler, Kommentarliste, Dirq) ist eine eigene Aufgabe und keine Voraussetzung für Shoqe.
- **F10 Sprechernotizen:** Version 1 legt keine Schreibweise fest. Sprechernotizen und Referentenansicht stehen als Idee
  in `IDEAS.md`.
