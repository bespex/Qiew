---
shoqe: 1
title: Shoqe
author: be spex
aspect: 16:9
lang: de
header: Qiew Suite
footer: "{author} | {title} | {n} / {total}"
---

# Shoqe
## Präsentationen aus Markdown – nur zum Zeigen

---

## Warum noch ein Viewer?

- Folien sind **Text**: lesbar ohne Programm, gut im Diff
- eine Datei, Bilder daneben – fertig
- Shoqe zeigt und spielt ab, mehr nicht

---

# Aufbau

---

<!-- layout: columns 45/55 -->

## Vom Text zur Folie

```mermaid
flowchart TD
  A[".shoqe.md"] --> B[in Folien teilen]
  B --> C[Layouts anwenden]
  C --> D[skalieren]
```

<!-- column -->

1. Front Matter lesen
2. An `---` in Folien teilen
3. Anweisungen der Folie anwenden
4. Auf Fenster oder Beamer skalieren

---

<!-- layout: center -->
<!-- footer: none -->

> Ein Betrachter bleibt ein Betrachter.

---

## Bedienung

| Taste | Wirkung |
| --- | --- |
| → / Leertaste | nächste Folie |
| ← | vorige Folie |
| F5 | Vollbild |
| Strg+Umschalt+O | Übersicht |
| Esc | Vollbild verlassen, dann schließen |
