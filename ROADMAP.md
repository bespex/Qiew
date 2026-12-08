# ROADMAP: Shoqe 0.1.0

Ziel: Shoqe zeigt Präsentationen aus Markdown (`.shoqe.md`) als Folien, im Fenster und im Vollbild, mit Kommentaren wie Marq, und ist als Teil der Qiew Suite veröffentlicht, zuerst als Alpha.

Stand: 2026-12-08

## E1: Rahmen vorbereiten

Status: erledigt

Ergebnis: Markdown-Pipeline und Kommentar-Kern liegen einheitlich im Rahmen (`packages/frame`, `crates/frame`), Marq 0.10.3 nutzt sie von dort.

## E2: Gerüst

Status: erledigt

Ergebnis: `apps/shoqe` öffnet Präsentationen, folgt ihnen und ist über den MIME-Typ `text/x-shoqe` im Dateimanager zugeordnet.

## E3: Format und Darstellung

Status: erledigt

Ergebnis: Präsentationen werden in Folien geteilt und mit Layouts, Kopf- und Fußzeile, Bildern, Diagrammen und Formeln in fester logischer Größe skaliert gezeigt; Überlauf verkleinert die Schrift bis 70 % und wird sonst markiert.

## E3b: Marp-kompatibles Format und Gestaltung

Status: erledigt

Ergebnis: Shoqe liest Marps Format (Anweisungen mit Vererbung, Seitenzahlen, Klassen, Bilder, Farben, Notizen) und gestaltet die Folien je Farbschema.

## E7: Alpha-Release

Status: in Arbeit

Ziel: Shoqe 0.1.0 ist als Alpha erschienen (`.deb`, AppImage, Paketquelle), CodeDeck kennt das Format.

Voraussetzung: E3b

- [~] T14 Shoqe: Alpha-Release
- [x] T15 Shoqe: Seite auf der Website

Prüfung: Der Tag `shoqe-v0.1.0` baut `.deb` und AppImage; `sudo apt install shoqe` installiert es.

## E6: Kommentieren

Status: in Arbeit

Ziel: Mit `--annotate` lassen sich Kommentare auf den Folien schreiben wie in Marq.

Voraussetzung: E1, E3b

- [~] T13 Shoqe: Kommentieren

Prüfung: Tests Z1–Z9 grün, Prüfliste aus `docs/ANNOTATE.md` von Hand durchlaufen.

## E5: Abspielen

Status: offen

Ziel: Ein Vortrag lässt sich im Vollbild halten, mit Tastatur und Presenter.

Voraussetzung: E3b

- [ ] T11 Shoqe: Abspielen

Prüfung: Vortrag mit einem Presenter durchgespielt.

## Später

- E4 Seitenleiste: die Hülle von Marqs Gliederung als Baustein im Rahmen (T4), darauf die Miniaturleiste in Shoqe (T12).
- Sprechernotizen und Referentenansicht, Export als PDF und HTML, Suche über alle Folien (siehe `apps/shoqe/KONZEPT.md`, Abschnitt 5).
