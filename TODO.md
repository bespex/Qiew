# TODO

Einzelne Apps stehen am Anfang des Eintrags (Dirq, Marq, …); ohne Kennzeichen betrifft ein Eintrag den gemeinsamen Rahmen (`crates/frame`, `packages/frame`).

## Offene Punkte & Prüfungen
<!-- Fragestellungen, offene Entscheidungen und notwendige Abklärungen -->
- [ ] **Tastenbelegung prüfen:** Alt+↑/↓ für den nächsten Abschnitt könnte mit Fenstermanagern kollidieren (Alternative Strg+↑/↓); Strg+Alt+M fühlt sich unter Linux ungewohnt an (Alternative Strg+Umschalt+M). Die Belegung steht an einer Stelle (`packages/frame/src/keys.ts`).
- [ ] **Dirq: Diff von Diffs?** Zwei Fassungen eines Patches vergleichen („Was hat sich seit meinem letzten Review am Vorschlag geändert?“). Braucht zuerst ein Konzept, auch für CodeDeck: wann ein Stand als gesehen gilt und wogegen verglichen wird. Vorher prüfen, ob das Aufblitzen beim Live-Review schon genügt; dann entfällt es.

## Geplante Aufgaben & Anpassungen
<!-- Konkrete Features, Refactorings und umsetzbare Arbeitspakete -->
- [ ] **Übergabe nur an ein laufendes Fenster:** Eine Option (etwa `--if-running`), mit der `--reuse` das Dokument nur übergibt, wenn schon ein Fenster läuft, und sonst nichts öffnet. Damit kann CodeDeck eine laufende Runde fortlaufend nachschicken, ohne ein geschlossenes Fenster wieder aufzumachen (Voraussetzung für „Dirq: Live in Dirq“).
- [ ] **Seitenleiste im Rahmen:** Die Hülle von Marqs Gliederung wandert als Baustein nach `packages/frame`: öffnen und schließen (Knopf, Strg+Umschalt+O, Esc), schweben oder angeheftet (die Seite macht Platz), Zustand für den nächsten Start merken, aktuellen Eintrag markieren. Den Inhalt liefert jede App selbst (Marq die Überschriften, Shoqe die Miniaturen). Marq nutzt die Hülle danach aus dem Rahmen, Patch-Release von Marq. Voraussetzung für die Miniaturleiste in Shoqe.
  - Fertig, wenn: Marqs Gliederung verhält sich unverändert und kommt aus dem Rahmen.
- [ ] **Navigationsfeld im Rahmen:** Baut auf der „Seitenleiste im Rahmen“ auf: in Marq „Gliederung“, in Dirq „Dateien“, je Eintrag Zähler (Kommentare, Änderungen), unten ein Abschnitt „Kommentare“ (in Dirq nur mit `--annotate`, in Marq immer). Dirqs Dateiliste und Kommentarliste gehen darin auf.
- [ ] **Dirq: Live in Dirq:** CodeDeck schickt den Diff der laufenden Runde bei jeder Änderung neu, entprellt, mit derselben `--id`; Dirq behält Ort, Faltungen und Kommentare und markiert Neues (das kann es schon). Braucht „Übergabe nur an ein laufendes Fenster“. In CodeDeck: an der laufenden Runde ein Schalter „Live in Dirq“.
- [ ] **Dirq: Syntaxfarben über die ganze Datei:** Hat Dirq mit `--repo` den Blob einer Datei geladen, wird die ganze Datei hervorgehoben und die Zeilen der Hunks werden daraus genommen, statt je Hunk ohne den Anfang der Datei. Das macht Kommentare und Zeichenketten richtig, die vor dem ersten Hunk beginnen.
- [ ] **Dirq: Verschobener Code:** Gelöschte und hinzugefügte Blöcke über Dateien hinweg vergleichen (ab 3 Zeilen, Leerraum am Rand egal), Paare als „verschoben“ markieren und verlinken, wie `git diff --color-moved`; innerhalb des Blocks geänderte Zeilen trotzdem zeigen.
  - Darstellung: eigene Farbe (blau statt rot/grün), am Rand ein Pfeil mit dem Ziel („verschoben von src/a.rs:40“); Klick springt hin, das Ziel blitzt auf, Alt+← geht zurück. In der Dateiliste eine eigene Zahl „↔ 38“, die nicht zu `+`/`−` zählt.
  - Test: der Algorithmus als reine Funktion (innerhalb einer Datei, über Dateien, mit kleiner Änderung im Block).
- [ ] **Dirq: Serien von Commits:** Eine Datei mit mehreren Patches (mbox, `git format-patch --stdout`) als Serie: oben die Commits mit Betreff, Wechsel mit Tasten, je Commit sein Kopf. CodeDeck liefert dafür alle Runden seit dem letzten Commit als mbox, je Runde mit Runde, Session, Prompt und Schlussworten.
- [ ] **Marq: Kommentare in Gliederung, Liste und Suche:**
  - Gliederung (`outline.ts`): je Überschrift die Zahl der offenen Kommentare darunter, Filter nach Typ.
  - Eine Liste „Alle Kommentare“ zum Springen, als Abschnitt im Navigationsfeld (wie die Kommentarliste in Dirq; am besten als gemeinsamer Baustein, siehe „Navigationsfeld im Rahmen“).
  - Suche (`@qiew/frame/search`): Kommentartexte werden gefunden, auch wenn keine Karte offen ist.
  - README um diese Teile ergänzen.
- [ ] **Shoqe: Format wie Marp:** `deck.ts` und `frontmatter.ts` auf die Marp-Syntax umstellen (`apps/shoqe/KONZEPT.md`, Abschnitt 1): Teilen an jeder Trennlinie, Anweisungen erben (`_` nur für eine Folie), `paginate` mit `hold`/`skip`, Kopf- und Fußzeile als ein Text, `class` (`lead`, `invert`, `section`, `columns`), `size` und logische Größe 1280 × 720, Bilder `![bg …]` und `![w:… h:…]`, `backgroundColor`/`color`/Hintergründe, Kommentare als Notizen. Beispiel und Tests anpassen.
  - Fertig, wenn: Tests mit Marp-Beispielen grün, Beispiel und Testpräsentationen sehen aus wie vorher oder besser.
- [ ] **Shoqe: Gestaltung der Folien:** Entwürfe für das Standardaussehen je Farbschema (`.scratch/shoqe-look/`); den gewählten in die Folien übernehmen, über Variablen, die Farbanweisungen überschreiben; Textfarbe nach Kontrast; `invert` als Gegenstück des Schemas; `theme: plain`.
  - Fertig, wenn: der gewählte Entwurf in allen vier Farbschemata umgesetzt ist.
- [ ] **Shoqe: Abspielen:** Tasten (auch Presenter; B und `.` für das Schwarzbild als Ausnahme von „keine Einzelbuchstaben“), Vollbild, Mauszeiger ausblenden, Bildschirmschoner im Vollbild unterdrücken, Mausrad und Klick im Vollbild, Live-Reload behält die Folie, `--line` zeigt die Folie zur Zeile.
  - Fertig, wenn: ein Vortrag lässt sich mit einem Presenter durchspielen.
- [ ] **Shoqe: Miniaturleiste:** anheftbare Leiste mit Miniaturen der Folien am Rand, Strg+Umschalt+O, gebaut auf der „Seitenleiste im Rahmen“.
- [ ] **Shoqe: Kommentieren:** `--annotate` wie in Marq über den Kommentar-Kern des Rahmens, Bedienung auf einer Ebene über der skalierten Folie, im Vollbild unsichtbar; zusätzliche Zusicherung Z9 (ein Kommentar ändert weder Folien noch Anweisungen noch Spalten) mit Test.
  - Fertig, wenn: Tests Z1–Z9 grün, Prüfliste aus `docs/ANNOTATE.md` von Hand durchlaufen.
- [ ] **Shoqe: Veröffentlichen:** README, `--help`, `KOMMENTARE.md`, Bildschirmfotos über `tools/screenshots`, Tag `shoqe-v*` in `release.yml`, Paket in `qiew` und `qiew-setup`, Zeile in der Qiew-README, Release 0.1.0.
  - Fertig, wenn: der Tag `shoqe-v0.1.0` baut `.deb` und AppImage.
