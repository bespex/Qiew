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

### Grundsatz: Marp-kompatibel

Eine Shoqe-Datei ist **gewöhnliches Markdown** und folgt der Syntax von **Marp** (Marpit und marp-core), dem
verbreitetsten offenen Werkzeug für Präsentationen aus Markdown. Einen förmlichen Standard gibt es nicht; Marp ist die
Referenz (Entscheidung F12, 2026-12-08). Daraus folgen drei Regeln:

1. **Wo Marp eine Schreibweise hat, gilt sie**, mit derselben Bedeutung. Keine eigenen Namen für dasselbe.
2. **Eigenes nur, wo Marp nichts hat** (Spalten, Kapitelfolien), und so, dass Marp es ohne Schaden übergeht: als Klasse
   oder als Kommentar.
3. **Was unseren Regeln widerspricht, wird gelesen und übergangen:** Themes und eigenes CSS (`theme` außer `plain`,
   `style`). Siehe F4.

Ohne Shoqe liest sich die Datei wie ein Dokument (GitHub, Editor, Marq), in Marp und in der Marp-Vorschau von VS Code als
Präsentation, dort nur ohne Spalten und ohne Shoqes Gestaltung.

### Dateiendung: `.shoqe.md`

`.shoqe.md`, daneben `.shoqe` (gleicher MIME-Typ, F2). Shoqe öffnet auch jede andere Markdown-Datei, die man ihm gibt,
also auch Marp-Präsentationen (`*.md` mit `marp: true`).

### Aufbau einer Datei

````markdown
---
marp: true
title: Qiew – ein Viewer je Dateityp
author: Bert Speckels
size: 16:9
lang: de
paginate: true
header: Qiew Suite
footer: "**be spex** · Dezember 2026"
---

<!-- _paginate: skip -->

# Qiew
## Ein Viewer je Dateityp

---

## Warum kleine Viewer?

- starten sofort
- tun eine Sache
- schreiben nie in die Datei

<!-- Hier kurz die eigene Erfahrung erzählen. -->

---

![bg left:40%](bilder/schichten.svg)

## Aufbau

- **Rahmen**: Werkzeugleiste, Farbschemata, Suche
- **App**: Parser und Darstellung

---

<!-- _class: columns 40/60 -->
<!-- _footer: "" -->

## Datenfluss

```mermaid
flowchart TD
  Datei --> Parser --> Folien
```

<!-- column -->

1. Datei lesen
2. In Folien teilen
3. Darstellen und skalieren

---

<!-- _class: invert lead -->

# Danke
````

### Folien trennen

- **Jede Trennlinie** beginnt eine neue Folie: `---`, `***`, `___`, `- - -` (wie Marp). Vor `---` steht eine
  **Leerzeile**, sonst ist `Text` ↵ `---` eine Setext-Überschrift und bleibt es. `***` und `___` brauchen keine.
- Nur Trennlinien auf oberster Ebene zählen, nicht in Listen, Zitaten oder Code (ergibt sich aus dem Teilen auf
  Token-Ebene, Abschnitt 3).
- Das Front Matter am Dateianfang ist keine Folie.

### Front Matter

Flache Liste `schlüssel: wert` (die YAML-Teilmenge, die Präsentationen nutzen), Werte wahlweise in Anführungszeichen.
Alle lokalen Anweisungen (unten) dürfen hier stehen; sie gelten dann als Vorgabe ab der ersten Folie.

| Schlüssel | Bedeutung | Vorgabe | Herkunft |
|---|---|---|---|
| `marp` | `true` schaltet in VS Code die Marp-Vorschau ein; Shoqe braucht es nicht, empfohlen | – | Marp |
| `size` | `16:9`, `4:3`; zusätzlich `16:10` | `16:9` | marp-core, `16:10` Shoqe |
| `lang` | Sprache, für die Silbentrennung | Systemsprache | Marpit |
| `theme` | Farbthema des Kits und Form in einer Zeile (Abschnitt „Aussehen“); jeder andere Name wird übergangen | Theme des Betrachters, Band | Marpit, Werte Shoqe |
| `title`, `author`, `date` | Fenstertitel, Übersicht, Metadaten | Dateiname, leer | Shoqe (Marp übergeht sie) |
| `headingDivider`, `math`, `style` | gelesen und übergangen (später, Abschnitt 5) | – | Marpit, marp-core |

### Anweisungen (Directives) wie Marp

Als HTML-Kommentar `<!-- schlüssel: wert -->` irgendwo in der Folie, mehrere auch in einem Kommentar (je Zeile eine),
oder im Front Matter. Wie in Marp gilt:

- **Ohne Unterstrich** gilt eine Anweisung für **diese und alle folgenden Folien**, bis sie neu gesetzt wird.
- **Mit Unterstrich** (`_class`, `_footer` …) gilt sie **nur für diese Folie** (Marp: „spot directive“).

| Anweisung | Wirkung | Herkunft |
|---|---|---|
| `paginate` | Seitenzahl unten rechts: `true` zeigt und zählt, `false` verbirgt und zählt, `hold` zeigt ohne zu zählen, `skip` verbirgt ohne zu zählen | Marpit |
| `header`, `footer` | Kopf- bzw. Fußzeile, ein Markdown-Text (fett, Code, Link, kleine Bilder wie ein Logo: `![h:24](logo.svg)`); `""` lässt sie weg | Marpit |
| `class` | Klassen der Folie, durch Leerzeichen getrennt (Tabelle unten) | Marpit |
| `backgroundColor`, `color` | Hintergrund- und Textfarbe der Folie (CSS-Farbe) | Marpit |
| `backgroundImage`, `backgroundSize`, `backgroundPosition`, `backgroundRepeat` | Hintergrund als CSS-Wert (`url(…)`, Verlauf); Vorgaben `cover`, `center`, `no-repeat` | Marpit |

Werte werden geprüft: Farben und Hintergründe nur als CSS-Wert ohne `;`, `{`, `}` oder `expression`; Bildadressen wie
alle Bilder (Abschnitt 3).

### Klassen

| Klasse | Wirkung | Herkunft |
|---|---|---|
| `lead` | Inhalt mittig, für Titel, Zitat, Kernaussage | marp-core (Theme Gaia) |
| `invert` | die Folie im Gegenstück des Farbschemas (hell ↔ dunkel) | marp-core |
| `section` | Kapitelfolie; Alt+↑/↓ springt von einer zur nächsten | Shoqe |
| `columns [40/60]` | Überschrift über die ganze Breite, darunter Spalten, getrennt durch `<!-- column -->`; Breiten in Prozent, auch drei (`30/30/40`), sonst gleich breit | Shoqe |

Andere Klassen werden übergangen. Ohne Klasse: Überschrift oben, Inhalt darunter. **Eine Folie nur aus Überschriften**
wird als Titelfolie gezeigt; Titel- und Kapitelfolien kommen so ohne Anweisung aus.

`<!-- column -->` ist für Marp ein gewöhnlicher Kommentar (dort eine leere Sprechernotiz) und schadet nicht.

### Bilder wie Marp

| Schreibweise | Wirkung |
|---|---|
| `![Alt](bild.png)` | Bild im Text; allein in einem Absatz füllt es den Platz, der bleibt, ohne verzerrt zu werden |
| `![w:300px](…)`, `![h:200px](…)`, `![width:300px height:200px](…)` | feste Größe in Pixeln der Folie (CSS-Längen, nicht `vw`/`vh`) |
| `![bg](…)` | Hintergrundbild über die ganze Folie; `cover` (Vorgabe), `contain` bzw. `fit`, `auto`, `50%` |
| `![bg left](…)`, `![bg right:40%](…)` | Bild auf einer Seite über die volle Höhe, der Inhalt daneben; ohne Angabe die Hälfte |

- Pfade relativ zur Präsentationsdatei, auch mit `../`; absolute Pfade und `https:` gehen ebenfalls. SVG, PNG, JPG,
  WebP, GIF. Ein fehlendes Bild zeigt einen Rahmen mit dem Pfad.
- Version 1 zeigt je Folie ein Hintergrundbild und ein Seitenbild (Marp ohne „advanced backgrounds“ ebenso); Filter
  (`![blur sepia](…)`) werden übergangen.
- ```` ```mermaid ````-Blöcke zeichnet dieselbe Zeichnung wie in Marq und Maiqe; sie werden wie Bilder eingepasst. Ein
  Diagramm neben dem Text steht in einer Spalte (`columns`); `![bg left]` nimmt nur Bilddateien, wie in Marp.
- `<picture>` mit eigenem Bild für ein dunkles Theme geht wie in Marq.

### Sprechernotizen wie Marp

**Jeder HTML-Kommentar, der keine Anweisung ist**, ist eine Notiz zu seiner Folie (Marpit). Ausgenommen sind Kommentare
für die KI und den Nutzer (`<!-- @ai: … -->`, `@me`, `@you`, Abschnitt 3) und `<!-- column -->`. Version 1 blendet
Notizen aus; die Referentenansicht (Abschnitt 5) zeigt sie. Weil ein beliebiger Kommentar eine Notiz sein darf, meldet
Shoqe unbekannte Schlüssel nicht; nur ungültige Werte bekannter Anweisungen (`size: 21:9`) bekommen im Fenster eine
dezente Marke.

### Aussehen

Ohne jede Farbangabe sieht eine Präsentation **fertig gestaltet** aus. Shoqe leitet die Gestaltung aus den Rollen
eines Farbthemas des be-spex-Kits ab (Grund, Text, Akzent; das Theme der Präsentation oder des Betrachters, siehe
unten), für jedes der elf Themes (F13, gewählt aus den Entwürfen in `.scratch/shoqe-look/`, Variante A2c mit heller
Titelfolie):

- **Inhaltsfolien** im Grundton des Themes, oben eine schmale Akzentlinie über die ganze Breite, vor `h2` eine kleine
  Marke in der Akzentfarbe, Aufzählungszeichen und Nummern in der Akzentfarbe.
- **Kopf- und Fußzeile** als Band über die ganze Breite, im Ton der Folie, nur etwas dunkler, mit einem leichten
  Schatten zum Inhalt hin. Schrift klein und gedämpft, die Seitenzahl in der Akzentfarbe.
- **Titelfolie** (eine Folie nur aus Überschriften, oder `lead`): zart in der Akzentfarbe getönt, der Titel in der
  Akzentfarbe, Untertitel in der Schriftfarbe.
- **Kapitelfolie** (`section`): etwas kräftiger getönt, eine kleine Kapitelnummer in der Akzentfarbe über dem Titel.
- Tauglich für Beamer: keine Verläufe über die Fläche, Kontrast nach WCAG AA.

`theme` wählt Farben und Form in einer Zeile, in beliebiger Reihenfolge (in Marp wählt `theme` die Gestaltung eines
Vortrags). Die Farben kommen aus einem Farbthema des be-spex-Kits (`@bespex/themes`); ohne eins folgen die Folien dem
Theme des Betrachters. Toolbar, Bühne und Seitenleiste bleiben immer im Theme des Betrachters (look.ts setzt das
Theme nur auf das Deck).

| Wort in `theme:` | Wirkung |
|---|---|
| ein Theme des Kits (`paper`, `fjord`, …, ohne `auto`) | die Folien in dessen Farben |
| fehlt, `shoqe` | Form wie oben: Band |
| `line`, `shoqe-line` | Kopf- und Fußzeile ohne Band, nur mit Haarlinie innerhalb der Ränder (Entwurf A1) |
| `plain` | ohne Gestaltung: Farben des Themes, keine Linien, Bänder, Tönungen |
| anderes Wort | übergangen |

Beispiele: `theme: fjord`, `theme: fjord line`, `theme: plain`. Die Folien lesen nur Rollen des Kits: Grund, Text,
Akzent (`accent` für Flächen, `accent-ink` für Text), für `invert` den invertierten Grund (`inv`, `on-inv`,
`accent-inv`), Code `code-*`. Bunt (`colorful`) zeigt statt des einen Akzents seine vier Bereichsfarben: oben als
Streifen, Titelfolie in Blau, Kapitelfolien reihum in Blau, Mint, Gelb und Koralle, Überschriften und Listenpunkte in
den Reihenfarben (fest in Shoqe, das Kit bleibt unverändert).

**Ausprobieren und übernehmen:** Im Menü „Slide Design“ der Toolbar lassen sich Theme und Form der Folien für eine
Datei übersteuern, ohne sie zu ändern (je Datei gemerkt, ein Punkt am Knopf zeigt es). „Write into Presentation“
schreibt die Wahl als Zeile `theme:` in den Kopf der Datei (Backend `save_theme`): nur diese Zeile ändert sich, nur
in der gezeigten Datei und nur, wenn sie noch so ist wie gezeigt. Das ist neben den Kommentaren mit `--annotate`
die zweite Ausnahme davon, dass Shoqe nicht schreibt.

Die Angaben der Präsentation (`backgroundColor`, `color`, Hintergründe, `invert`) setzen nur die Farben der Folie und
gehen der Gestaltung vor; Band und Linie leiten sich dann aus diesen Farben ab. Fehlt die Textfarbe, wählt Shoqe sie
nach dem Kontrast zum Hintergrund (F4).

### Was im Format absichtlich fehlt

Marps Themes und eigenes CSS (`theme: gaia`, `style`), Übergänge, Animationen, Positionsangaben. Was Version 1 nicht hat, aber
vorgesehen ist, steht in Abschnitt 5.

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
| Farbschema | wählt der Nutzer | wählt der Nutzer; Shoqe gestaltet die Folien passend dazu, eine Präsentation darf Farben setzen (F4) |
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
| F8 / Umschalt+F8 | nächster / voriger Kommentar | wie Marq |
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
  src/frontmatter.ts   flaches Front Matter lesen; Tests
  src/color.ts         hell oder dunkel: Band, Schrift auf eigener Hintergrundfarbe; Tests
  src/slides.ts        Deck → DOM der Folien (Layouts, Kopf/Fuß, Bilder, Mermaid)
  src/look.ts          Theme und Form der Folien: aus der Datei, übersteuert, Menü „Slide Design“
  src/stage.ts         Skalieren, Einpassen, Überlauf, Vollbild, Schwarzbild
  src/nav.ts           aktuelle Folie, Tasten, Sprung zu Zeile n
  src/thumbs.ts        Miniaturen der Folien in der Seitenleiste des Rahmens
  src/annotate-ui.ts   Kommentarbedienung auf der skalierten Folie
  src/styles.css       Fenster und Folien: Shoqes Gestaltung aus den Rollen des Themes
  src-tauri/src/lib.rs AppInfo, open_file, resolve_assets, save_theme, Fenster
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
   jedem `hr`-Token auf oberster Ebene (wie Marp). Das bringt drei Dinge von selbst mit: Trennlinien in Code, Listen und
   Zitaten zählen nicht, Setext-Überschriften bleiben Überschriften, und jedes Token behält seine echte Zeilennummer
   (`tok.map`). Das brauchen `--line` und die Kommentare.
4. **Anweisungen herausziehen:** `html_block`-Tokens, die bekannte Anweisungen enthalten, werden zu den Werten der Folie
   und nicht mitgerendert; Anweisungen ohne `_` gehen an die folgenden Folien weiter. Andere Kommentare außer
   `@`-Kommentaren werden zu Notizen. `<!-- column -->` teilt die Tokens der Folie in Spalten. Bilder mit `bg` im
   Alt-Text werden zu Hintergrund oder Seitenbild der Folie.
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

- Jede Folie hat eine **feste logische Größe**, die von Marp: 1280 × 720 bei 16:9, 960 × 720 bei 4:3, dazu 1280 × 800
  bei 16:10. Alles darin ist in diesen Pixeln gesetzt (Grundschrift 28 px), auch Größenangaben wie `![w:300px]`, die so in
  Shoqe und Marp gleich groß sind. Eine Folie sieht deshalb auf jedem Bildschirm und Beamer **gleich** aus, nur größer
  oder kleiner.
- `stage.ts` berechnet `s = min(Breite / 1280, Höhe / 720)` des verfügbaren Platzes (ResizeObserver) und skaliert die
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
- **Ort der Bedienung** (umgesetzt in `src/annotate-ui.ts`): Die Marken gehören zur Folie und stehen in ihrem linken
  Rand (72 px) neben dem Block, skaliert mit ihr; im Flex-Satz der Folie setzt `placeMarks` ihre Höhe nach jedem
  Einpassen. Die Karte mit dem Text sitzt ebenfalls auf der Folie, behält aber ihre Größe (`--scale`). Randknopf und
  Eingabekarte liegen auf einer Ebene **über** der Bühne, unskaliert; die Eingabe unter dem Block, über ihm, wenn unten
  der Platz fehlt. F8 springt über die Folien hinweg zum nächsten Kommentar. Einen eigenen freien Rand braucht die
  Bühne nicht, der Folienrand genügt.
- **Ohne `--annotate`** werden vorhandene Kommentare dezent gezeigt, wie in Marq. **Im Vollbild** sind sie nie zu sehen.

---

## 4. Etappen (Vorschlag)

| Etappe | Ziel | Prüfung |
|---|---|---|
| **E1 Rahmen vorbereiten** | Markdown-Pipeline und Kommentar-Kern aus Marq im Rahmen | Marqs Tests grün, Marq von Hand unverändert, `npm run check` grün |
| **E2 Gerüst** | `apps/shoqe` startet, öffnet eine Datei, folgt ihr, MIME und Desktop-Eintrag | `shoqe example.shoqe.md`, Doppelklick im Dateimanager öffnet Shoqe |
| **E3 Format und Darstellung** | `deck.ts` mit Tests, Layouts, Kopf- und Fußzeile, Bilder, Mermaid, Skalierung, Überlauf | Beispiel und Testpräsentationen sehen bei 1280 × 720, 1920 × 1080 und 4:3 gleich aus |
| **E3b Marp-kompatibles Format** | Format wie Marp (Abschnitt 1), Farbanweisungen, Shoqes Gestaltung je Farbschema | Tests mit Marp-Beispielen; Entwurf der Gestaltung vom Nutzer gewählt und umgesetzt |
| **E4 Seitenleiste** (verschoben auf nach 0.1.0, mit der Miniaturleiste) | Hülle von Marqs Gliederung (öffnen, anheften, merken) als Baustein im Rahmen; den Inhalt liefert die App | Marqs Gliederung unverändert, aber aus dem Rahmen |
| **E5 Abspielen** | Tasten, Vollbild, Schwarzbild, Live-Reload behält die Folie, `--line` | Vortrag mit Presenter durchspielen |
| **E6 Kommentieren** (vorgezogen vor E5) | `--annotate` wie Marq, Z9 | Tests Z1–Z9; von Hand wie die Prüfliste in `docs/ANNOTATE.md` |
| **E7 Alpha-Release** (vor E5 und E6) | README, `--help`, `--format`, Release 0.1.0 als Alpha | Tag `shoqe-v0.1.0` baut `.deb` und AppImage |

---

## 5. Umfang von Version 1 und später

**Alpha (0.1.0):** E1–E3b und E7, ohne Vollbild und Kommentare. **0.2.0:** dazu E6, die Kommentare. **Version 1:** alles aus Abschnitt 1 und den Etappen E1–E7, dazu das Unterdrücken des Bildschirmschoners im
Vollbild. Formeln (KaTeX) und Syntaxfarben in Codeblöcken
kommen mit der gemeinsamen Pipeline ohne Mehraufwand mit.

**Später, nach Nutzen geordnet:**

1. **Referentenansicht:** zweites Fenster auf dem Laptop mit aktueller und nächster Folie, den Notizen (Kommentare wie in
   Marp, Abschnitt 1) und Uhr; die Folien laufen auf dem Beamer.
2. **Export** als PDF (eine Folie je Seite) und als eigenständiges HTML, wie Marqs Export, mit eingebetteten Bildern.
3. **Suche** (Strg+F) über alle Folien, springt zur Folie mit dem Treffer.
4. **Mermaid-Dateien als Bild:** `![](ablauf.mmd)` zeichnet die Datei, damit Diagramme mit Maiqe geteilt werden können.
5. **Aufblitzen** der Folie, die sich beim Live-Reload geändert hat; Bilder neu laden, wenn sich die Bilddatei ändert.
6. **Schrittweises Aufdecken** wie Marp: Listen mit `*` bzw. `1)` decken ihre Punkte einzeln auf. Vorher prüfen, ob das
   Autoren überrascht, die `*` und `-` beliebig verwenden.
7. **Teilen an Überschriften** wie Marp (`headingDivider: 2`), für Markdown-Dateien ohne Trennlinien.
8. **Mehr von Marps Bildern:** mehrere Hintergründe nebeneinander, Filter (`![sepia]`), `<!-- fit -->` in Überschriften.
9. **Eigenes CSS je Präsentation** (`style`), auf die Folien begrenzt, falls Shoqes Gestaltung nicht reicht.

---

## 6. Entscheidungen und offene Fragen

### Entschieden (2026-12-08)

- **F1 Repository:** Shoqe lebt nur im Monorepo, in `apps/shoqe`, wie alle Qiew-Programme. Ein eigenes Repository gibt es
  nicht. Das versehentlich angelegte `bespex/Shoqe` wird gelöscht.
- **F2 Endung:** `.shoqe.md`, daneben `.shoqe`. Einfache `.md`-Dateien spielt Shoqe ab, wenn man sie ihm gibt.
- **F3 Anweisungen:** HTML-Kommentare wie Marp (F12), Spaltenwechsel mit `<!-- column -->`.
- **F4 Farbschema** (neu gefasst): Grundlage ist das Farbschema des Nutzers, Shoqe gestaltet die Folien dazu passend (F13).
  Eine Präsentation darf mit Marps Anweisungen `backgroundColor`, `color`, Hintergrundbildern und `class: invert` je
  Folie oder für alle Farben setzen; fehlt die Textfarbe, wählt Shoqe sie nach dem Kontrast. Themes und eigenes CSS
  bleiben außen vor.
- **F5 Folie:** Logische Größe wie Marp, 1280 × 720 bei 16:9 (statt zuerst 1600 × 900), Grundschrift 28 px, Vorgabe 16:9.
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
- **F10 Sprechernotizen** (neu gefasst mit F12): Schreibweise wie Marp, jeder Kommentar, der keine Anweisung und kein
  `@`-Kommentar ist. Version 1 blendet sie aus; die Referentenansicht kommt später (Idee in `IDEAS.md`).
- **F12 Marp-kompatibel:** Wo Marp eine Schreibweise hat, gilt sie mit derselben Bedeutung; Eigenes nur, wo Marp nichts
  hat, und so, dass Marp es übergeht (Abschnitt 1). Das ersetzt die eigenen Namen des ersten Entwurfs (`layout`,
  `aspect`, Kopf- und Fußzeile mit drei Feldern und Platzhaltern, `shoqe: 1`).
- **F13 Gestaltung:** Ohne Farbangaben sind die Folien elegant gestaltet, abgeleitet aus den Rollen des Themes.
  Gewählt: Kopf- und Fußzeile als etwas dunkleres Band mit leichtem Schatten, helle getönte Titelfolie (Entwurf A2c
  mit heller Titelfolie). `theme: shoqe-line` gibt die Variante mit Haarlinie, `theme: plain` schaltet die Gestaltung
  ab (Abschnitt 1, „Aussehen“).
