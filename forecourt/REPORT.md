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

## The loop

Buying is a chain, not a button:

1. **Find it** on CarBay. The card carries generation, engine, fuel, power,
   condition, mileage, colour, and the equipment actually fitted — from a
   catalogue of thirty-seven, weighted by the car's year, trim and price, so a
   2003 poverty-spec hatch carries eight things and a loaded 2021 carries
   twenty-nine.
2. **Work out what it is worth** — two hours at the desk. The answer is a band,
   and Market Sense is what narrows it from ±35% to ±6%.
3. **Check the register** — fifty pounds, and it tells you what the seller did
   not. Seventeen cars in a hundred have something on them.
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

150 days, 25 runs per strategy, played by machine through the same code the
screen runs. `quiet` is the control: identical to `sensible` in every line but
whether it declares a fault.

| strategy | median worth | worst | sold | comebacks | busted |
|---|---|---|---|---|---|
| **sensible** — straight, prepares stock, uses finance and part-exchange | **£25,401** | £8,331 | 73 | 22 | 0/25 |
| sharp — buys well, prices high, spends nothing | £26,382 | £8,757 | 24 | 8 | 0/25 |
| careless — overpays, never looks first | £18,030 | £8,779 | 106 | 57 | 0/25 |
| quiet — the same as sensible, but tells them nothing | £13,629 | −£10,433 | 65 | 311 | 1/25 |
| grinder — sensible, but open 06:00 to 23:00 | £11,604 | −£649 | 90 | 29 | 0/25 |

Being straight is worth **1.86×** hiding faults, and it carries none of the
downside: the honest run never went below £8,331, the quiet one went to
−£10,433 and went bust. Two playstyles sit at the top — turn stock quickly, or
buy well and hold out — which is the intent. Overpaying and burning out both
lose.

## Three bugs the harness found that nobody would have seen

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
