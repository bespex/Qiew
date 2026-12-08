---
marp: true
title: Shoqe
author: be spex
size: 16:9
lang: de
paginate: true
header: Qiew Suite
footer: "**be spex** · Shoqe"
---

<!--
_paginate: skip
_header: ""
_footer: ""
-->

# Shoqe
## Präsentationen aus Markdown – nur zum Zeigen

---

## Warum noch ein Viewer?

- Folien sind **Text**: lesbar ohne Programm, gut im Diff
- eine Datei, Bilder daneben – fertig
- Shoqe zeigt und spielt ab, mehr nicht

<!-- Das Format ist das von Marp: dieselbe Datei läuft auch dort. -->

---

<!-- _class: section -->

# Aufbau

---

<!-- _class: columns 45/55 -->

## Vom Text zur Folie

```mermaid
flowchart TD
  A[".shoqe.md"] --> B[in Folien teilen]
  B --> C[Anweisungen anwenden]
  C --> D[skalieren]
```

<!-- column -->

1. Front Matter lesen
2. An Trennlinien in Folien teilen
3. Anweisungen der Folie anwenden
4. Auf Fenster oder Beamer skalieren

---

<!-- _class: lead -->
<!-- _footer: "" -->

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
