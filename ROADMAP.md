# ROADMAP: Shoqe 0.1.0

Ziel: Shoqe zeigt Präsentationen aus Markdown (`.shoqe.md`) als Folien, im Fenster und im Vollbild, mit Kommentaren wie Marq, und ist als Teil der Qiew Suite veröffentlicht.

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

Status: in Arbeit

Ziel: Shoqe liest das Format wie Marp, setzt Farbangaben um und gestaltet Folien ohne Farbangaben elegant, je Farbschema.

Voraussetzung: E3

- [ ] Shoqe: Format wie Marp
- [ ] Shoqe: Gestaltung der Folien

Prüfung: Tests mit Marp-Beispielen grün; Beispiel und Testpräsentationen in allen vier Farbschemata im gewählten Entwurf.

## E4: Seitenleiste

Status: offen

Ziel: Die Hülle von Marqs Gliederung ist ein anheftbarer Baustein im Rahmen, den Shoqe für die Miniaturleiste nutzt.

- [ ] Seitenleiste im Rahmen

Prüfung: Marqs Gliederung verhält sich unverändert und kommt aus dem Rahmen.

## E5: Abspielen

Status: offen

Ziel: Ein Vortrag lässt sich im Vollbild halten, mit Tastatur, Presenter und Miniaturleiste.

Voraussetzung: E3b, E4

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
