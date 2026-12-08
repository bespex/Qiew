# ROADMAP: Shoqe 0.1.0

Ziel: Shoqe zeigt Präsentationen aus Markdown (`.shoqe.md`) als Folien, im Fenster und im Vollbild, mit Kommentaren wie Marq, und ist als Teil der Qiew Suite veröffentlicht.

Stand: 2026-12-08

## E1: Rahmen vorbereiten

Status: in Arbeit

Ziel: Markdown-Pipeline und Kommentar-Kern liegen einheitlich im Rahmen, Marq nutzt sie von dort.

- [x] Markdown-Pipeline in den Rahmen
- [ ] Kommentar-Kern in den Rahmen

Prüfung: Marqs Tests grün, Marq von Hand unverändert, `npm run check` grün, Patch-Release von Marq.

## E2: Gerüst

Status: offen

Ziel: `apps/shoqe` startet, öffnet eine Datei, folgt ihr und ist im Dateimanager zugeordnet.

Voraussetzung: E1

- [ ] Shoqe: Gerüst

Prüfung: `shoqe example.shoqe.md` öffnet die Datei; Doppelklick im Dateimanager öffnet Shoqe.

## E3: Format und Darstellung

Status: offen

Ziel: Präsentationen werden in Folien geteilt und mit Layouts, Bildern und Diagrammen skaliert gezeigt.

Voraussetzung: E2

- [ ] Shoqe: Deck aus Markdown
- [ ] Shoqe: Folien darstellen
- [ ] Shoqe: Skalieren und Überlauf

Prüfung: Beispiel und Testpräsentationen sehen bei 1280 × 720, 1920 × 1080 und 4:3 gleich aus.

## E4: Seitenleiste

Status: offen

Ziel: Die Hülle von Marqs Gliederung ist ein anheftbarer Baustein im Rahmen, den Shoqe für die Miniaturleiste nutzt.

- [ ] Seitenleiste im Rahmen

Prüfung: Marqs Gliederung verhält sich unverändert und kommt aus dem Rahmen.

## E5: Abspielen

Status: offen

Ziel: Ein Vortrag lässt sich im Vollbild halten, mit Tastatur, Presenter und Miniaturleiste.

Voraussetzung: E3, E4

- [ ] Shoqe: Abspielen
- [ ] Shoqe: Miniaturleiste

Prüfung: Vortrag mit einem Presenter durchgespielt.

## E6: Kommentieren

Status: offen

Ziel: Mit `--annotate` lassen sich Kommentare auf den Folien schreiben wie in Marq.

Voraussetzung: E1, E3

- [ ] Shoqe: Kommentieren

Prüfung: Tests Z1–Z9 grün, Prüfliste aus `docs/ANNOTATE.md` von Hand durchlaufen.

## E7: Veröffentlichen

Status: offen

Ziel: Shoqe 0.1.0 ist als `.deb` und AppImage erschienen und in der Suite eingetragen.

Voraussetzung: E5, E6

- [ ] Shoqe: Veröffentlichen

Prüfung: Der Tag `shoqe-v0.1.0` baut `.deb` und AppImage.

## Später

- Sprechernotizen und Referentenansicht, Export als PDF und HTML, Suche über alle Folien (siehe `apps/shoqe/KONZEPT.md`, Abschnitt 5).
