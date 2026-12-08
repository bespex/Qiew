---
marp: true
title: Orbit 2.0
paginate: true
header: Orbit API · Release 2.0
footer: "**Orbit** · Sprint review, March 2027"
---

<!-- _class: columns 45/55 -->

## How a request flows

```mermaid
flowchart TD
  C[Client] --> G[Gateway]
  G --> S[Service]
  S --> D[(Store)]
```

<!-- column -->

1. The client sends a request
2. The gateway checks the token
3. The service answers from the store

> 40 % faster than Orbit 1.x

---

## What changes for you

- **Faster start**: half the time
- Settings move into one file
- `orbit migrate` converts the old ones
