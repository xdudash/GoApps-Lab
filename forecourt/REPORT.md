# Forecourt — status report

Date: 19 December 2026 · Repo: `xdudash/GoApps-Lab`

## What it is

A used-car dealership simulator for iPhone and iPad, built against a reference
on the App Store that lists forty countries and fifteen cities each and models
almost none of it. Forecourt models one pitch and one trade properly.

App Store name: **Forecourt: Car Dealer**. Bundle id `com.worldwork.forecourt`.

## Where it stands

| Piece | State |
| --- | --- |
| Economy (`web/js/`) | Finished: valuation, faults, market, auctions, buyers, comebacks, finance. |
| Content | 12 invented marques, 38 models, 8 segments, 22 faults, 8 buyer types, 12 news events, 5 pitches. |
| Interface | Nine screens, all playable, no console errors across a 25-day automated run. |
| Art | Every car drawn by code — 8 silhouettes, real paint colours, dents, rust, mismatched panels. No images ship. |
| Sound | Synthesised: bid blips, the gavel, notes counted, shutters. |
| Balance | `tools/balance.mjs`, four strategies, run after every change to the economy. |
| Save | Local, resumes mid-career. |
| Ads | None. There is no advertising code in this game at all. |
| iOS app (`ios/`) | Xcode project — a WKWebView shell, never compiled. |
| App icon | 1024×1024, no alpha — drawn by the game's own car code. |
| Store listing | Name, subtitle, keywords, description, privacy answers, review notes — limits checked. |
| Screenshots | 7 captions, 6.9" and 6.5", captured from a real fifteen-day career. |

## The design argument

The reference sells breadth: stocks, property, a petrol station, forty
countries, an advent calendar. Underneath it is a shop with a Buy button and a
Sell button. Forecourt makes three bets instead:

1. **Imperfect information is the game.** Every car has faults; most are
   invisible; an inspection costs £95 and finds about four fifths of them.
   Every auction is a bet on what you cannot see.
2. **Time costs money.** Rent, wages, adverts and floorplan interest are
   charged daily, so stock that will not move bleeds you.
3. **Honesty is an economic decision.** Declaring a fault costs 60% of what it
   knocks off; hiding it costs nothing until the car comes back. The harness
   runs a control strategy identical to the best one except that it never
   declares: it earns a third as much and goes bust nine times in thirty.

## What is actually blocking submission

1. **It has never been compiled.** The Xcode project was written by hand.
2. **Nobody outside the team has played it.** The gate for this game is day
   three, not the first ten seconds.
3. The name is unverified and there is no privacy-policy page.

## Decisions worth remembering

- **Invented marques, deliberately.** A made-up badge can be given a character
  — reliable but dull, fast and fragile, cheap to buy and ruinous to fix — and
  the player learns it by losing money. A real badge brings opinions the game
  did not teach.
- **Three separate lists per car:** what is wrong with it, what the dealer
  knows, and what buyers have been told. Conflating the last two removes the
  only interesting decision in the game.
- **The valuation is explainable in one line per term**, and the car page shows
  every term. A tycoon game that pulls prices out of a hat cannot be played
  well, only played for a while.
- **Estimates are noisy on purpose.** A perfect valuation turns every auction
  into arithmetic; the appraiser's job is to narrow the band, not remove it.
- **Cars are drawn, not photographed.** It is the single biggest visual
  difference from everything else in the category, it costs nothing to ship,
  and it means a rusty car looks rusty.

## Bugs worth not repeating

- The first fault generator gave a mean of 5.15 faults per car, with some at
  twelve — it treated a target *count* as a per-fault probability. Found by
  printing the distribution over 2,000 cars, not by looking at one.
- The first balance pass had hiding faults *beating* honesty, because declaring
  cost nearly as much as the fault itself while hiding only risked a refund.
  Fixed by pricing disclosure at 60% of the hit and raising both the comeback
  odds and what reputation does to the enquiry rate.
- The enquiry rate was so low that an early career made one sale a fortnight.
  The number came from a plausible-looking formula nobody had played.

## How to ship it

```
cd forecourt/ios && ./sync-web.sh && open Forecourt.xcodeproj
```

Set the team, run on a device, play three days, then Archive → Distribute.

## If it comes back to development

1. Part-exchange: a buyer who wants to leave their own car against yours is the
   obvious next decision, and the valuation code already supports it.
2. Finance: selling on monthly payments changes who can afford what, and is how
   the trade really makes its money.
3. A second site that runs itself badly without a manager.
4. Localisation — but the writing is the product here, so not by machine.

## Where the balance stands

180 days, 30 runs each, four strategies played by machine. `quiet` is the
control: it plays exactly like `sensible` but never declares a fault.

| strategy | median worth | worst | sold | comebacks | busted | level | badges |
|---|---|---|---|---|---|---|---|
| **sensible** — straight, uses finance and takes part-exchanges at 0.90 | **£150,351** | £23,497 | 94 | 3 | 1/30 | 8 | 17 |
| sharp — straight but mean, allows 0.78 | £70,328 | £31,960 | 30 | 7 | 0/30 | 5 | 10 |
| careless — overpays, allows 1.14 | £60,504 | £9,438 | 24 | 6 | 5/30 | 4 | 8 |
| quiet — hides every fault, no finance, no part-exchange | £21,777 | −£6,361 | 46 | 12 | 14/30 | 5 | 9 |

Being straight is not a tax: it wins by more than twice the next best, and it is
also the safest. Hiding faults busts one run in two.

## What is in it

Nine modules, no runtime code shared with any other game in this repo, and no
image assets — every car on screen is drawn by `art.js` from its segment,
colour and condition.

- An auction with live rivals, reserves and a buyer's fee
- Private sellers who come down slowly
- A workshop with bays, real bills and real days
- Twenty-two faults across three lists: what is true, what you know, what you told them
- Eight buyer types who haggle, spot things, walk, and come back
- Part-exchange and 48-month finance
- Four skills, five tiers each, every tier moving a number
- Twenty-four achievements that pay
- Five districts, staff, a floorplan, and a market that moves by month

## Shipping

- `web/` — the game, as ES modules
- `build/index.html` — the same game as one 173 KB file, which is what gets
  published; nothing can fail to load because there is nothing else to load
- `ios/` — an Xcode shell serving the build over a custom URL scheme
- `store/` — listing, ASO and seven screenshots in two iPhone sizes
