# <Product name> — <one-line positioning>

<Two or three sentences: what the player or user actually does, in plain
English. No marketing. Someone who has never seen the product should be able to
picture it from this paragraph alone.>

**Status:** <idea | prototype | web build playable | iOS in progress | released>
**Working title:** <name> (App Store availability verified: yes/no)
**Bundle id (proposed):** `com.goappslab.<slug>`

## What the player does

<The core loop. If there are modes or sections, a table.>

## Why this product exists

<The honest reason. What demand it answers, what the competition gets wrong,
and why it can grow without paid user acquisition. If there is no answer to the
last point, say so — that is a reason to reconsider the product.>

## Growth

<The specific loop that brings users without a budget. "ASO" alone is not an
answer; name the query or the shareable artifact.>

## Monetization

<Which line is the main one and why.>

## Folders

| Folder | Contents |
|---|---|
| `docs/` | `SPEC.md` — mechanics, formulas, scope |
| `mockups/` | Screens and their generator |
| `web/` | Web build — the reference implementation |
| `ios/` | Flutter port |

## Running the web build

```bash
cd web
python3 -m http.server 8777
```

## Next step

<One concrete thing, with the gate it has to pass.>
