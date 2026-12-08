# IDEAS

<!-- Entwürfe. Nicht ohne ausdrückliche Freigabe umsetzen. -->

Einzelne Apps stehen im Titel (Dirq, Hyqe, …); ohne Kennzeichen betrifft eine Idee den gemeinsamen Rahmen.

## Kommentare zu Projektdateien
Heute nimmt CodeDeck Kommentare nur zu Patches an, die es Dirq gegeben hat (Feld `doc`). Für Xaq und für Elemente, die in Hyqe nur ein Skript erzeugt, trüge die Nachricht stattdessen den Pfad der Datei, und CodeDeck nähme Kommentare zu jeder Projektdatei an, die es selbst mit `--annotate` geöffnet hat. (Hyqe schreibt Kommentare sonst wie Marq in die Datei, `apps/hyqe/KOMMENTARE.md`.)

## Weitere Wege zurück zu CodeDeck
Eine Auswahl (Textstelle, Zeilen, Hunk, jq-Ergebnis) als Anhang mit Herkunft schicken („An CodeDeck“). Jede Aktion braucht ihre eigene Freigabe und eine Prüfung in CodeDecks Hub.

## Aussehen wie CodeDeck
Farbschema und Sprache beim Start mitgeben.

## Bild-Viewer (zwei neue Apps, etwa Piq und Sviq)
Brainstorm vom 2026-11-26. Getrennt für Pixelbilder (PNG, JPG und was WebKitGTK sonst zeigt) und SVG: Bei Pixelbildern bezieht sich ein Kommentar auf ein Rechteck, bei SVG auf ein Element.
- **Pixelbilder kommentieren:** Mit `--annotate` einen Rahmen ziehen und kommentieren; der Kommentar geht wie bei Dirq an CodeDeck, nicht in die Datei (Metadaten sähe die KI nicht, im Diff wären sie unsichtbar). Nachricht etwa `{"v":1,"action":"region_comment","source":"piq","id":…,"file":…,"rect":{x,y,w,h},"size":{w,h},"text":…,"doc":…}`; CodeDeck schneidet den Ausschnitt selbst aus und hängt ihn an den nächsten Prompt. Braucht „Kommentare zu Projektdateien“.
- **SVG kommentieren:** Element anklicken (Brotkrumen, „eine Ebene höher“, Rahmen über mehrere Elemente) und den Kommentar wie in Hyqe als `<!-- @ai: … -->` vor das Element schreiben; Hyqes Elementwahl, `annotate.rs` und Xaq für den Quelltext wiederverwenden. Ein Klick auf ein Element springt zur Zeile im Quelltext.
- **Für CodeDeck sonst nützlich, nach Nutzen:** Vorher/nachher vergleichen (nebeneinander, Schieberegler, Überblenden, Pixel-Differenz; mit `--repo` gegen `HEAD`; Dirq könnte binäre Bildänderungen dorthin abgeben); Live-Reload mit Aufblitzen der geänderten Stelle; Pipette und Messen; Ausschnitt als Anhang an CodeDeck; Infofeld (Größe, Transparenz, Farbprofil, Dateigröße, EXIF mit GPS-Warnung); Icons in allen Größen auf hellem und dunklem Grund; Bilder im Ordner durchblättern.
- **Einschätzung:** Als reiner Bildbetrachter bringt die App neben Loupe wenig. Der Kern wären der Rahmen-Kommentar an CodeDeck und der Vergleich. Reihenfolge: Pixelbilder mit Kommentar, dann Vergleich, dann SVG. Zoomen und Verschieben könnten aus Maiqe in den Rahmen wandern.

## Dirq: Datei als gesehen abhaken
Schalter im Kopf jeder Datei, „3 von 7 gesehen“, Sprung zur nächsten ungesehenen; gemerkt je Fingerabdruck des Datei-Diffs (`~/.local/state/dirq/viewed.json`), so dass eine geänderte Datei wieder ungesehen ist. Mit CodeDeck abgeglichen (dort „Angesehen“), etwa über einen Kopf `X-CodeDeck-Viewed`.

## Dirq: Hunk oder Datei an CodeDeck anhängen
„An CodeDeck“ an einem Hunk, als Text des Hunks mit Datei und Zeilen.

## Dirq: An dieser Zeile bearbeiten
CodeDeck öffnet die Datei im gewählten Editor an der Zeile.

## Dirq: Hunk zurücknehmen
Dirq bittet, CodeDeck legt einen Snapshot an und nimmt nur diesen Hunk aus dem Arbeitsordner zurück (`git apply -R` des Hunks); nur wenn der Hunk dort noch so steht.

## Dirq: Kommentare einer früheren Runde wiedersehen
CodeDeck schreibt offene Zeilenkommentare in den Patch-Kopf (`X-CodeDeck-Note: <datei>:<zeile> <text>`), Dirq zeigt sie als Karten.

## Dirq: Einen Bereich statt einer Zeile kommentieren
Über die Zeilennummern aufziehen. Heute bewusst nur eine Zeile, wie in CodeDeck.

## Hyqe: Kommentar an einer Textstelle
Text markieren, „+“, der Kommentar zitiert die Stelle (`<!-- @ai: „Preis pro Monat“ → … -->`), statt am ganzen Element. Das Kommentieren selbst ist gebaut (2026-11-26, `apps/hyqe/KOMMENTARE.md`).

## Hyqe: Kommentare in der Quelltextansicht
In der Quelltextansicht (Strg+U) eine Marke an der Zeile, Klick öffnet dieselbe Karte.

## Hyqe: Randknopf auf Seiten ohne Rand
Bei weniger als 24 px links liegt das „+“ über dem Element. Denkbar: oben links über der Kante, oder ein schmaler Streifen links neben dem Frame, solange `--annotate` gilt.

## Hyqe: Elemente, die nur ein Skript erzeugt
Diagramme und gerenderte Listen haben keinen Anker; heute wird der nächste Vorfahr mit Anker gewählt. Für sie bliebe der Weg über CodeDeck (`sendComment` mit Datei und Beschreibung, siehe „Kommentare zu Projektdateien“).

## Hyqe: Strg+Alt+M ohne Zeiger über der Seite
Heute nur am Element unter dem Zeiger; Marq nimmt sonst den ersten sichtbaren Block.

## Marq: Eine Textstelle als Anker
Der Kommentar hält die gemeinte Stelle als Zitat fest (`<!-- @ai["Once, add"]: … -->`), ohne bestehende Kommentare zu brechen.

## Xaq: Kommentare an Knoten für die KI
Mit `--annotate` wie in Dirq: Konfigurationen und Testdaten in XML schreibt oft eine KI; ein Kommentar am Element oder Attribut sagt ihr, was dort anders sein soll. Randknopf und Eingabekarte am Knoten im Baum, Senden über den Rahmen (`@qiew/frame/annotate`, `sendComment`); Anker sind die Zeile und der Pfad des Knotens (XPath, z. B. `/config/limits/burst`), beides wird mitgesendet. Xaq schreibt nichts in die Datei (bewusst nicht die Marq-Variante). CodeDeck-Seite wie bei Hyqe („Kommentare zu Projektdateien“).

## Shoqe: Sprechernotizen und Referentenansicht
Text zu einer Folie, den nur der Vortragende sieht, gezeigt in einem zweiten Fenster auf dem Laptop (aktuelle und nächste Folie, Notizen, Uhr), während der Beamer nur die Folie zeigt. Die Schreibweise steht fest (wie Marp: jeder Kommentar, der keine Anweisung und kein `@`-Kommentar ist; `apps/shoqe/KONZEPT.md`, F10); Version 1 blendet die Notizen nur aus.
