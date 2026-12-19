# Forecourt — where it stands

A used-car dealership for iOS, built web-first. You buy cars from people who
know what they have, get them home, put them right or say what is wrong with
them, and sell them to people who do not want to pay what you want.

## What it is

Eight tabs, on a clock that runs in hours.

| Tab | What is in it |
|---|---|
| **Phone** | Enquiries, as conversations with the people who rang |
| **Vehicles** | Stock, cars on the way, and a car's own Service / Price & Sale / Info |
| **Business** | The books, the pitch you rent, property |
| **HR** | Five kinds of staff, behind Business Management 3 |
| **Skills** | Sixteen skills, four categories, twenty levels each |
| **Browser** | CarBay, DealerConnect, ProShop, Online Banking, LandLot, TradeWeek |
| **Shop** | Kit you buy once and own, behind Logistics 4 |
| **Profile** | How you are holding up, working hours, the month's contracts, the shelf |

## What this has that the games it sits next to do not

Most dealership games are wide: more tabs, more passive income, more lists.
This one is deep in the two things the job is actually made of — judging a car
and judging a person.

**The car's paperwork is real, and it is readable.** Every car carries a
service book with dated stamps, named garages and the work done; a test record
with pass, fail and the advisories the tester wrote; and a list of previous
keepers with names, towns and the years they had it. The advisories are drawn
from the faults the car actually has, so a player who reads them knows roughly
what the inspection is going to find before paying for one. A gap in the book
is worth more than any description in the advert.

**One car in sixteen has been wound back**, and catching it is the sharpest
decision in the game. A clocked car looks like a bargain: the clock says 48,900
and the price matches. The tell is in what the seller did *not* photograph —
"the seller has not shown the most recent two tests" — and fifty pounds at the
register settles it, because the register has every test and the mileage on
each. Buy one without looking and you have paid retail for a car that is worth
a third less and will need everything. Sell one without saying so and the buyer
has it checked, wants all of their money back, and your name is round the trade
by teatime.

**Buyers object to the car, not to the price.** "How do I know it has not been
round a tree?" is answered by showing the register check — if you ran one. "A
hundred and fifteen thousand is a lot of miles" is answered by pointing at the
service book — if there are stamps in it. "It is a bit tired, if I am honest"
is answered by having cleaned it. The game checks each answer against the car
rather than taking the player's word for it, so a claim you cannot support
costs you more than saying nothing. Every hour and every pound spent preparing
a car comes back at this exact moment, or does not.

**A car on the pitch costs money every day it is there** — its share of the
rent, interest on the money tied up in it, and the depreciation — and the
screen says so in pounds rather than leaving it to be felt.

## The loop

Buying is a chain, not a button:

1. **Find it** on CarBay, and read what came with it. The card carries generation, engine, fuel, power,
   condition, mileage, colour, and the equipment actually fitted — from a
   catalogue of thirty-seven, weighted by the car's year, trim and price, so a
   2003 poverty-spec hatch carries eight things and a loaded 2021 carries
   twenty-nine.
2. **Work out what it is worth** — two hours at the desk. The answer is a band,
   and Market Sense is what narrows it from ±35% to ±6%.
3. **Check the register** — fifty pounds for every test on file and the mileage
   on each. Seventeen cars in a hundred have damage recorded; about one in
   sixteen has had the clock wound back.
4. **Haggle** on a keypad. Sellers have a name, a type and a floor; a chancer
   holds out and someone who needs the money this week does not.
5. **Get it home.** Six ways, costed per kilometre: drive it back yourself,
   send a driver, your own trailer, your own transporter, hire one, or a
   forwarder. Three of them need kit or staff you do not have yet. If you go
   yourself, nobody is on the pitch while you are out.
6. **Take delivery.** The handover checklist is the first proper look anyone
   has had at it, and what turns up is not always what the advert said.

Then you prepare it, price it, and wait for the phone.

## Time, and what it costs you

Everything is in hours. Researching a price costs two. A round trip to Vossen
costs a day and a half. The paperwork on a handover costs two more.

Your working day is yours to set. A long one brings more people through the
gate, builds stress and drains energy — and a worn-out dealer values cars
worse and takes less for them. Footfall is deliberately *not* affected: people
walk onto a forecourt because it is open, not because of the mood of whoever
is standing there. The cost of a long day falls on judgement, which is where
the player can see it.

## Skills

Sixteen skills across Purchasing, Selling, Service and Business. Twenty levels
each — three hundred and twenty in all — bought with money, not points. Every
level moves a number the player can read before and after. Some open a part of
the game that was shut:

| Gate | Needs |
|---|---|
| Taking photographs | Photography 1 |
| The ProShop | Logistics 4 |
| Customer finance | Finance 4 |
| Your own ramp | Workshop 5 |
| Hiring staff | Business Management 3 |
| Express test slots | Inspections 9 |
| Retrofitting equipment | Workshop 11 |
| Mortgages | Property 8 |

## Where the balance stands

180 days, 30 runs per strategy, played by machine through the same code the
screen runs. `quiet` is the control: identical to `sensible` in every line but
whether it declares a fault.

| strategy | built | gross profit | refunds paid | reputation |
|---|---|---|---|---|
| **sensible** — straight, prepares, checks the register, answers honestly | **£240,729** | £161,000 | £3,000 | 100 |
| grinder — the same, but open 06:00 to 23:00 | £232,230 | £143,000 | £2,000 | 100 |
| sharp — buys well, prices high, spends nothing getting ready | £156,147 | £85,000 | £0 | 98 |
| careless — caves to every objection, overpays | £97,040 | £19,000 | £4,000 | 85 |
| quiet — the same as sensible, but bluffs and hides a wound-back clock | £55,459 | £31,000 | £30,000 | 0 |

**Straight dealing is worth 4.34×**, up from 1.86× before the paperwork and the
objections existed — and nothing was weighted to make it so. An honest answer
to an objection raises what the buyer will pay and a bluff lowers it, because
the game checks the answer against the car. Fifty pounds at the register walks
the honest dealer away from the clocked car that the other one buys and hands
the money back for later.

`built` is net worth plus what went into training. Judging on net worth alone
got this backwards for a while: the harness spends spare cash on skills, so the
strategy earning the most measured worst, because the money had left the books.
It had not left the business.

Two playstyles sit near the top — turn stock quickly, or buy well and hold out.
Caving to every objection, burning out and lying all lose.

## Four bugs the harness found that nobody would have seen

**Every repair lost money.** A slipping clutch restored £626 of value and cost
£1,420 to put right. The workshop, the bays, the mechanic and the whole
Workshop skill were therefore decoration, and the winning move was to sell
everything broken. The cause was that repair prices were retail quotes, and a
dealer pays trade. Work is now priced at trade and returns about £1.30 on the
pound — worth doing, not free money.

**Valeting did nothing.** It changed the picture and no number at all.

**Stress was counted three times**, including against footfall, so a
seventeen-hour day produced exactly as many enquiries as a ten-hour one and the
working-hours setting had nothing to decide.

**The documents broke every price in the game.** Attaching a car's paperwork as
`car.history` overwrote the one-word field — "full", "partial", "none" — that
the valuation reads, so `retailValue` returned NaN, every asking price was NaN,
and nothing could be listed for sale at all. The paperwork is `car.docs` now.
The bundler's same-name check caught three more collisions of the same kind
before they could do the same thing.

## What ships

- `web/` — the game, as ES modules
- `build/index.html` — the same game as one file, which is what is published;
  nothing can fail to load because there is nothing else to load
- `ios/` — an Xcode shell serving the build over a custom URL scheme
- `store/` — the listing, the ASO, and ten screenshots in two iPhone sizes,
  every one of them taken by a bot that actually played the game
- `tools/balance.mjs` — the harness above
- `tools/bundle.mjs` — the single-file build. It derives its namespaces from
  each module's exports rather than a hand-kept list, and refuses to build when
  two modules declare the same top-level name.

## Still to do

- The App Store build itself needs a Mac: this repo cannot compile or submit.
- DealerConnect (wholesale) and marketing campaigns are gated but not built.
- No AdMob yet, by decision.
