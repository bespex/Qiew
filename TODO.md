# TODO

<!-- Nächste Kennungen: T17, I1. -->

Einzelne Apps stehen am Anfang des Eintrags (Dirq, Marq, …); ohne Kennzeichen betrifft ein Eintrag den gemeinsamen Rahmen (`crates/frame`, `packages/frame`).

## Offene Punkte
<!-- Fragestellungen, offene Entscheidungen, notwendige Abklärungen -->
- [ ] T1 Tastenbelegung prüfen
  - Alt+↑/↓ für den nächsten Abschnitt könnte mit Fenstermanagern kollidieren (Alternative Strg+↑/↓); Strg+Alt+M fühlt sich unter Linux ungewohnt an (Alternative Strg+Umschalt+M). Die Belegung steht an einer Stelle (`packages/frame/src/keys.ts`).
- [ ] T2 Dirq: Diff von Diffs?
  - Zwei Fassungen eines Patches vergleichen („Was hat sich seit meinem letzten Review am Vorschlag geändert?“). Braucht zuerst ein Konzept, auch für CodeDeck: wann ein Stand als gesehen gilt und wogegen verglichen wird. Vorher prüfen, ob das Aufblitzen beim Live-Review schon genügt; dann entfällt es.

## Aufgaben
- [~] T16 Shoqe und Marq: Links auf Markdown-Dateien mit Sprungmarke
  - Warum: Eine Präsentation verweist auf ausführliche Notizen (`[Details](a.md#a1-auftrag)`); Shoqe öffnete solche Links nicht, Marq verlor die Sprungmarke.
  - Fertig, wenn: ein Klick in Shoqe die Datei in Marq an der Überschrift öffnet (ohne Marq oder bei anderen Dateien im Programm des Desktops), Marq Links `datei.md#kennung` folgt und Zurück an die Stelle des Klicks führt; Patch-Release von Marq und Shoqe.
- [ ] T3 Übergabe nur an ein laufendes Fenster
  - Eine Option (etwa `--if-running`), mit der `--reuse` das Dokument nur übergibt, wenn schon ein Fenster läuft, und sonst nichts öffnet. Damit kann CodeDeck eine laufende Runde fortlaufend nachschicken, ohne ein geschlossenes Fenster wieder aufzumachen (Voraussetzung für „Dirq: Live in Dirq“).
- [ ] T4 Seitenleiste im Rahmen
  - Die Hülle von Marqs Gliederung wandert als Baustein nach `packages/frame`: öffnen und schließen (Knopf, Strg+Umschalt+O, Esc), schweben oder angeheftet (die Seite macht Platz), Zustand für den nächsten Start merken, aktuellen Eintrag markieren. Den Inhalt liefert jede App selbst (Marq die Überschriften, Shoqe die Miniaturen). Marq nutzt die Hülle danach aus dem Rahmen, Patch-Release von Marq. Voraussetzung für die Miniaturleiste in Shoqe.
  - Fertig, wenn: Marqs Gliederung verhält sich unverändert und kommt aus dem Rahmen.
- [ ] T5 Navigationsfeld im Rahmen
  - Baut auf der „Seitenleiste im Rahmen“ auf: in Marq „Gliederung“, in Dirq „Dateien“, je Eintrag Zähler (Kommentare, Änderungen), unten ein Abschnitt „Kommentare“ (in Dirq nur mit `--annotate`, in Marq immer). Dirqs Dateiliste und Kommentarliste gehen darin auf.
- [ ] T6 Dirq: Live in Dirq
  - CodeDeck schickt den Diff der laufenden Runde bei jeder Änderung neu, entprellt, mit derselben `--id`; Dirq behält Ort, Faltungen und Kommentare und markiert Neues (das kann es schon). Braucht „Übergabe nur an ein laufendes Fenster“. In CodeDeck: an der laufenden Runde ein Schalter „Live in Dirq“.
- [ ] T7 Dirq: Syntaxfarben über die ganze Datei
  - Hat Dirq mit `--repo` den Blob einer Datei geladen, wird die ganze Datei hervorgehoben und die Zeilen der Hunks werden daraus genommen, statt je Hunk ohne den Anfang der Datei. Das macht Kommentare und Zeichenketten richtig, die vor dem ersten Hunk beginnen.
- [ ] T8 Dirq: Verschobener Code
  - Gelöschte und hinzugefügte Blöcke über Dateien hinweg vergleichen (ab 3 Zeilen, Leerraum am Rand egal), Paare als „verschoben“ markieren und verlinken, wie `git diff --color-moved`; innerhalb des Blocks geänderte Zeilen trotzdem zeigen.
  - Darstellung: eigene Farbe (blau statt rot/grün), am Rand ein Pfeil mit dem Ziel („verschoben von src/a.rs:40“); Klick springt hin, das Ziel blitzt auf, Alt+← geht zurück. In der Dateiliste eine eigene Zahl „↔ 38“, die nicht zu `+`/`−` zählt.
  - Test: der Algorithmus als reine Funktion (innerhalb einer Datei, über Dateien, mit kleiner Änderung im Block).
- [ ] T9 Dirq: Serien von Commits
  - Eine Datei mit mehreren Patches (mbox, `git format-patch --stdout`) als Serie: oben die Commits mit Betreff, Wechsel mit Tasten, je Commit sein Kopf. CodeDeck liefert dafür alle Runden seit dem letzten Commit als mbox, je Runde mit Runde, Session, Prompt und Schlussworten.
- [ ] T10 Marq: Kommentare in Gliederung, Liste und Suche
  - Gliederung (`outline.ts`): je Überschrift die Zahl der offenen Kommentare darunter, Filter nach Typ.
  - Eine Liste „Alle Kommentare“ zum Springen, als Abschnitt im Navigationsfeld (wie die Kommentarliste in Dirq; am besten als gemeinsamer Baustein, siehe „Navigationsfeld im Rahmen“).
  - Suche (`@qiew/frame/search`): Kommentartexte werden gefunden, auch wenn keine Karte offen ist.
  - README um diese Teile ergänzen.
- [ ] T11 Shoqe: Abspielen
  - Tasten (auch Presenter; B und `.` für das Schwarzbild als Ausnahme von „keine Einzelbuchstaben“), Vollbild, Mauszeiger ausblenden, Bildschirmschoner im Vollbild unterdrücken, Mausrad und Klick im Vollbild, Live-Reload behält die Folie, `--line` zeigt die Folie zur Zeile.
  - Fertig, wenn: ein Vortrag lässt sich mit einem Presenter durchspielen.
- [ ] T12 Shoqe: Miniaturleiste
  - anheftbare Leiste mit Miniaturen der Folien am Rand, Strg+Umschalt+O, gebaut auf der „Seitenleiste im Rahmen“.
- [~] T13 Shoqe: Kommentieren
  - `--annotate` wie in Marq über den Kommentar-Kern des Rahmens, Bedienung auf einer Ebene über der skalierten Folie, im Vollbild unsichtbar; zusätzliche Zusicherung Z9 (ein Kommentar ändert weder Folien noch Anweisungen noch Spalten) mit Test.
  - Fertig, wenn: Tests Z1–Z9 grün, Prüfliste aus `docs/ANNOTATE.md` von Hand durchlaufen.
  - [x] Kommentarbedienung `apps/shoqe/src/annotate-ui.ts`, Backend-Befehle, `--annotate` in `--help`
  - [x] Test Z9 auf jedem Block der Beispiele (einfügen, abhaken, löschen)
  - [x] Von Hand: Marke, „+“, F7 über Folien, Eingabe und Speichern in der echten App
  - [ ] Prüfliste aus `docs/ANNOTATE.md` vollständig von Hand
  - [x] Prompt für CodeDeck: Shoqe bekommt `--annotate` (in `.scratch/prompts/` von CodeDeck)
  - [x] Release 0.2.0 mit Kommentaren und neuem Icon; Formatseite der Website neu erzeugen
- [~] T14 Shoqe: Alpha-Release
  - [x] `shoqe --format` gibt die Beschreibung des Formats aus (`apps/shoqe/FORMAT.md`)
  - [x] Prompt für CodeDeck: Regel, wenn Shoqe installiert ist, und `.shoqe.md` in Shoqe öffnen (in `.scratch/prompts/` von CodeDeck)
  - [x] README, Release-Notes 0.1.0 („Alpha-Release“), Tag `shoqe-v*` in `release.yml`, Zeile in der Qiew-README
  - [x] Tag `shoqe-v0.1.0` gesetzt, Release mit `.deb` und AppImage erschienen
  - [x] Paketquelle: `shoqe` in `repos.json`, Metapaket `qiew` 1.2 empfiehlt es
  - [ ] AUR: Eintrag in `packages.json` ist lokal vorbereitet; der Ordner hat noch kein Repository, und `shoqe-bin` muss einmal im AUR angelegt werden
  - Fertig, wenn: `sudo apt install shoqe` die Alpha installiert.
