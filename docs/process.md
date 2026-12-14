# Development process

## Why this process exists

Previous products were built in the wrong order: full content (hundreds of
levels, shop, meta-progression) on top of a core mechanic that had never been
tested on a real player. Content hides the fact that the first ten seconds do
not hook anyone.

This process inverts that.

## Stage 1 — Prototype (2 days, hard limit)

Build **only** the core interaction. No menus beyond a start button, no
monetization, no meta-progression, no settings, no polish pass.

The prototype must answer one question: *is the core action satisfying enough
to repeat?*

## Stage 2 — Prototype gate

Give the prototype to **at least five people who are not on the team**. Observe,
do not explain. Kill criteria — any one of these and the product is dropped:

- Fewer than 3 of 5 testers start a second attempt without being asked.
- Median session under 90 seconds.
- A tester has to ask what to do.

Dropping a prototype at this stage costs two days. Dropping it after release
costs two months.

## Stage 3 — Web version

A complete, playable web build: all modes, scoring, progression, statistics.
Validated in a browser, iterated on quickly, and shareable by link for testing.

## Stage 4 — Feel pass

The part that cannot be generated and must be done by hand: timing curves,
easing, feedback delay, audio attack, hit weight. Expect dozens of iterations
on single interactions. This is the difference between a product and a clone.

## Stage 5 — iOS version

Flutter port of the validated web version. Real ad units, IAP, consent,
analytics, store assets.

## Stage 6 — Metrics

The only numbers that decide whether a product lives:

- **D1 retention** — below 30% the product is dead regardless of features.
- **Session length** — target above 4 minutes for a trainer.
- **Sessions per day** — a trainer should be opened more than once a day.

Level count, feature count and content volume are not metrics.
