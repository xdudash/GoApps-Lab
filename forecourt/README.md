# Forecourt — Car Dealer

Buy a car for less than it is worth. Find out what is wrong with it. Decide
whether to fix it, declare it, or hope. Sell it for more than it stands you at.
Do that until the yard becomes a showroom.

**Status:** web build complete and playable · iOS shell written, never compiled
**Working title:** Forecourt (App Store availability not verified)
**Bundle id (proposed):** `com.worldwork.forecourt`

## Why this one exists

The dealership games on the store are broad and thin: forty countries, fifteen
cities each, stocks, property, a petrol station, an advent calendar — and
underneath it a shop where you press Buy and press Sell. Breadth is cheap to
list on a store page and it is the first thing a player stops noticing.

Forecourt goes the other way. One city, one pitch, one trade — and the actual
job modelled properly:

- **You cannot see what you are buying.** Every car has faults. Some are
  obvious on a walk-round; most are not. An inspection costs £95 and finds
  about four fifths of them. That gap is the whole game.
- **Money has a time cost.** Rent, wages, advertising and floorplan interest
  are charged every day, so a car that will not sell is bleeding you whether
  you look at it or not.
- **Honesty is an economic decision, not a morality meter.** Declaring a fault
  costs you about 60% of what it knocks off the price. Hiding it costs you
  nothing — until the car comes back with a refund and your reputation goes
  with it. Both are playable. One of them is better, and the balance harness
  proves it rather than the game lecturing about it.

## The loop

1. **Buy** — a live auction with real rival bidders, or a private seller who
   will haggle. Auction cars are cheap because nobody in the hall has driven
   them either.
2. **Find out** — inspect it, or do not and sell it as it looks.
3. **Make it ready** — repair what pays for itself, valet it, declare what is
   left.
4. **Price it** — the slider shows what the price does to your chance of an
   enquiry and to your margin. Ten per cent over the market and the phone stops.
5. **Sell it** — buyers arrive with their own budgets, patience and eye for a
   fault. Haggle, concede, or watch them walk.
6. **Close up** — bills, interest, the workshop, the news, and whatever the
   stock is worth in the morning.

## What is modelled

| | |
|---|---|
| **Valuation** | Age, mileage against the mileage it should have, condition, service history, owners, recorded damage, trim, colour, badge and this month's demand. Every term is visible on the car's page. |
| **Faults** | 22 of them, from kerbed alloys to a failing battery pack, each with a repair cost that scales with the marque's parts prices and the segment's labour rate, a value hit, a workshop time, and a chance of being invisible. |
| **The market** | Eight segments on mean-reverting daily walks, a seasonal pull, and twelve news events with a stated cause — a fuel spike, a cold snap, a battery scare, a rate rise. |
| **Auctions** | Rival bidders who value the car off what they can see, bid up to their own limit and then stop. |
| **Buyers** | Eight kinds, each with a budget multiplier, patience, and a nose for a fault you did not mention. |
| **Comebacks** | Undisclosed serious faults return as a refund and a reputation hit, days later. |
| **The business** | Five pitches from a back yard to a flagship, workshop bays, four staff roles at three levels each, four advertising tiers, and a floorplan at 27% a year charged daily. |

## The art

Every car in the game is **drawn by code** from its own data — eight silhouettes,
the paint it was sold in, dents where you would really get them, rust creeping
up from the sills, a mismatched panel in the wrong shade. There is no
photography and no stock icon set in the app, and there is no real marque: the
twelve makes are invented so that a player learns *this* game's reputations
rather than bringing their own.

## Balance

`tools/balance.mjs` plays the economy with four stated strategies and reports
the spread. The current figures over 180 days, 30 runs each:

| strategy | median net worth | busted |
|---|---|---|
| sensible — buys under trade, fixes what pays, declares the rest | **£83,100** | 1/30 |
| sharp — buys hard, fixes only cosmetics, says nothing | £38,900 | 1/30 |
| careless — overpays, never inspects, asks over the market | £34,300 | 6/30 |
| quiet — identical to *sensible* but never declares a fault | £26,100 | 9/30 |

`quiet` is the control: the only difference from `sensible` is honesty, and it
costs two thirds of the business. That is the argument the game is making, and
it is checked on every change rather than asserted.

## Folders

| Folder | Contents |
|---|---|
| `docs/` | `SPEC.md` — the formulas, in full |
| [`web/`](web/) | Web build — reference implementation, playable |
| `tools/` | `balance.mjs`, the economy harness |
| `store/` | App Store listing, ASO and screenshots |
| `ios/` | WKWebView shell, never compiled |

## Next step

Prototype gate in `../docs/process.md`: five people outside the team play the
web build. For this game the question is not "is it fun in ten seconds" but
"did they finish day three".
