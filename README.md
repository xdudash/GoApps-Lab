# GoApps Lab

Repository for all GoApps Lab mobile products. One folder per product, each
containing its specification, mockups and code.

## Layout

```
/docs                 Studio-wide standards: checklists, process, release rules
/<product>/
    docs/             Specification (SPEC.md), decisions, analytics plan
    mockups/          Screen mockups (SVG) and exported previews
    web/              Web version — built and validated first
    ios/              Flutter / iOS version — built after the web version proves out
```

## Products

| Folder | Name | Stage |
|---|---|---|
| `aim/` | Aim — mobile aim trainer | Web prototype |

## Workflow

1. Specification goes in `docs/SPEC.md` before any code.
2. Mockups go in `mockups/` and define the visual target.
3. The **web version is built first** — it is cheap to iterate and can be tested
   by real people in a browser within minutes.
4. Only once the web version passes the prototype gate (see
   `/docs/process.md`) is the iOS version started in `ios/`.
5. Commits go straight to `main`. No pull requests, no review gates.

## Brand

- Lime `#D8FA3A` on near-black `#0D0E10`
- Mark: three crossing round-capped strokes (asterisk)
- Wordmark: bold white, tight tracking
