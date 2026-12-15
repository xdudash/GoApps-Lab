# Pour — Exact Measure

Hold to pour, let go on the number. The glass has no markings, the flow is
never the same twice, and the stream keeps running after you release.

**Status:** web build complete and playable · iOS shell written, never compiled
**Working title:** Pour (App Store availability not verified)
**Bundle id (proposed):** `com.worldwork.pour`

## What the player does

A target is given — 165 ml, say. The player holds anywhere to pour and releases
to stop. The flow ramps and surges, so seconds cannot be counted, and a tail
keeps running for up to 200 ms after release: a player who lets go exactly on
the number always overshoots. Reading the stream is the skill.

## Why this product exists

`perfect pour` and bartending-practice searches are a real if modest niche, and
the mechanic is immediately legible: a person understands the task in one
second and can tell exactly how badly they did. That is unusually good for the
first ten seconds, which is where most casual games lose people.

## The millisecond you missed

After every pour the game says how late or early the release was — worked out
by stepping the same flow curve it just poured, not estimated. Nothing teaches
the timing faster than being told "140 ms too late" four times in a row.

## The glasses

A glass is a profile: its radius at every height. That is what makes this more
than a timer. In a cone the level races at the bottom and crawls at the top; in
a coupe it is the reverse. The same 180 ml sits at a different height in every
glass, so the shape has to be read as well as the stream.

Nine profiles: tumbler, taper, vase, flute, coupe, bulb, hourglass, carafe,
shot. Volume is a solid of revolution sliced 240 ways, so the level and the
volume never disagree on screen.

## Modes

| Mode | What changes |
|---|---|
| **Classic** | Eight pours into eight different glasses. |
| **Blind** | The glass is covered. Only the stream and the sound are left. |
| **Top Up** | The glass already has something in it; the target is the total. |
| **Survival** | The margin tightens with every pour. One miss ends it. |
| **Time Attack** | Sixty seconds, every pour within eight millilitres counts. |

Each mode keeps its own personal best and its own scoring curve.

## Challenges

24 fixed challenges in four chapters of six: Straight, Tapered, Curved,
Difficult. A challenge is a glass, a capacity, a target and a flow seed, so it
is the same pour for every player.

- **Stars.** Three per challenge, 72 in total, with thresholds in millilitres —
  3.0 ml on *First Glass*, 6.5 ml on *Last Call*.
- **Chapters unlock on stars** — 6, 16 and 30.
- **Every card draws its own glass**, filled to its own target.

The base flow follows the target, so a pour takes two or three seconds whether
it is 40 ml into a shot glass or 540 into a carafe.

## Missions

Eight, written against this game's own numbers.

## Advertising

This game owns its advertising logic — `web/js/ads.js`, written for this game
and shared with nothing.

- **Interstitial:** one per 4 finished runs, never after a personal best.
- **Rewarded:** the flow curve behind every pour. Player-initiated.
- **Consent:** asked once before any personalised ad request.
- **Remove ads:** a purchase flag honoured by every placement.

**Ads are off in this build.** `ADS_ENABLED` is `false` in `web/js/ads.js`.

## Folders

| Folder | Contents |
|---|---|
| `docs/` | `SPEC.md` — flow, glasses, scoring, progression |
| [`web/`](web/) | Web build — reference implementation, playable |
| `store/` | App Store listing, ASO and screenshots |
| `ios/` | WKWebView shell, never compiled |

## Next step

Prototype gate in `../docs/process.md`: five people outside the team play the
web build.
