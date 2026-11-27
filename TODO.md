# TODO

Einzelne Apps stehen am Anfang des Eintrags (Dirq, Marq, …); ohne Kennzeichen betrifft ein Eintrag den gemeinsamen Rahmen (`crates/frame`, `packages/frame`).

## Offene Punkte & Prüfungen
<!-- Fragestellungen, offene Entscheidungen und notwendige Abklärungen -->
- [ ] **Tastenbelegung prüfen:** Alt+↑/↓ für den nächsten Abschnitt könnte mit Fenstermanagern kollidieren (Alternative Strg+↑/↓); Strg+Alt+M fühlt sich unter Linux ungewohnt an (Alternative Strg+Umschalt+M). Die Belegung steht an einer Stelle (`packages/frame/src/keys.ts`).
- [ ] **Dirq: Diff von Diffs?** Zwei Fassungen eines Patches vergleichen („Was hat sich seit meinem letzten Review am Vorschlag geändert?“). Braucht zuerst ein Konzept, auch für CodeDeck: wann ein Stand als gesehen gilt und wogegen verglichen wird. Vorher prüfen, ob das Aufblitzen beim Live-Review schon genügt; dann entfällt es.

## Geplante Aufgaben & Anpassungen
<!-- Konkrete Features, Refactorings und umsetzbare Arbeitspakete -->
- [ ] **Übergabe nur an ein laufendes Fenster:** Eine Option (etwa `--if-running`), mit der `--reuse` das Dokument nur übergibt, wenn schon ein Fenster läuft, und sonst nichts öffnet. Damit kann CodeDeck eine laufende Runde fortlaufend nachschicken, ohne ein geschlossenes Fenster wieder aufzumachen (Voraussetzung für „Dirq: Live in Dirq“).
- [ ] **Navigationsfeld im Rahmen:** Marqs Gliederung (`outline.ts`, Strg+Umschalt+O, anheftbar) wird ein Baustein für alle: in Marq „Gliederung“, in Dirq „Dateien“, je Eintrag Zähler (Kommentare, Änderungen), unten ein Abschnitt „Kommentare“ (in Dirq nur mit `--annotate`, in Marq immer). Dirqs Dateiliste und Kommentarliste gehen darin auf.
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
