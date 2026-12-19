# Forecourt — specification

Every formula the game uses. Nothing here is tuned by feel alone: the harness
in `tools/balance.mjs` plays the economy after each change.

## 1. Time
A day is a turn. Buy, work, price, close up — then bills, market drift, the
workshop, and any comeback that has come due. There is no real-time timer
anywhere in the game, and no energy.

## 2. The car
```
marque, model, segment, year, miles, trim, colour, owners, history,
recorded damage, faults[], knownFaults[], disclosed[]
```
`faults` is the truth. `knownFaults` is what the dealer has found out.
`disclosed` is what buyers have been told. They are three different lists, and
the difference between the last two is the moral centre of the game.

Faults are drawn in proportion to how common each kind is, scaled by a target
count:
```
load = clamp((age/11 + miles/190000) × 2.0 × (1.45 - reliability), 0.08, 3.4)
P(fault i) = clamp(load × bias(i) / Σbias, 0, 0.75)
bias: cosmetic 1.9, wear 1.5, mechanical 0.75, serious 0.38
```
Measured over 3,000 cars: mean 2.15 faults, 18% with none, 12% with five.

## 3. Valuation
```
base    = list × e^(-segDep × marqueDep × age) × (1 - 0.06 × min(1, age/3))
mileage = clamp(1 - 0.20 × tanh(1.25 × (miles - expected)/max(20k, expected)), 0.78, 1.20)
          expected = 11,500 × age
cond    = Π (1 - hit_i) over the faults
history = {full 1.055, partial 1.0, none 0.925} × (1 - 0.016 × max(0, owners-2))
          × (recorded ? 0.84 : 1)
retail  = base × mileage × cond × history × trim × colour
          × (0.93 + 0.14 × prestige) × demand
trade   = retail × clamp(0.835 - 0.085/wanted, 0.68, 0.80)
```
The trade spread widens on cars nobody wants, which is why a slow car is
cheap to buy and slow to sell.

Repairs: `parts = cost × 0.62 × marque.parts`, `labour = cost × 0.38 ×
segment.labour`, less 10% a level of mechanic.

## 4. What the player is told
```
spread = 0.17 × (1 - 0.82 × appraiserSkill)
estimate = value × (1 + N(0,1) × spread)   shown as a low–high band
```
At no appraiser the band is about ±17%; at the best it is about ±3%. A perfect
valuation would make every auction arithmetic, so the noise is the game.

## 5. The market
Each segment is a mean-reverting walk:
```
index += (1 - index) × 0.06 + N(0,1) × 0.016,  clamped 0.62..1.48
```
plus a seasonal factor (sports in summer, SUVs in winter, vans in January and
September, family cars in August) and any live news event. Events last 10–20
days, start with probability 0.09 a day, and never more than two at once.

## 6. Auctions
Each rival values the car off what is visible:
```
seenHit = Π (1 - hit) over the obvious faults
max     = trade / seenHit × U(0.72, 0.94) × seenHit
```
The clock steps every 850 ms; a rival takes it on with probability
`0.55 + 0.35 × nerve`. The lot ends when nobody will go on. The hammer adds 8%.

## 7. Enquiries
```
priceTerm = 1.9 / (1 + e^(-9 × (fair - ask)/fair))
P(enquiry) = 0.26 × priceTerm × segDemand × marketDemand × marqueAppeal
           × footfall × advert × (0.60 + 0.80 × rep/100)
           × (valeted ? 1.10 + 0.035 × detailer : 1)
           × clamp(1 - daysInStock/150, 0.55, 1) × (1 + 0.16 × sales)
```
Ten per cent over the market roughly halves the rate; ten under roughly
doubles it.

## 8. Buyers
```
told    = Π (1 - hit × 0.60) over the disclosed faults
ceiling = retail × buyer.pay × told × (1 + 0.02 × sales) × (1 + N(0,1) × 0.045)
```
A fault the buyer finds for themselves costs `hit × 1.25` instead of
`hit × 0.60`. Walking away:
```
P(walk) = clamp(2.6 × over + 0.12 × (round-1) - 0.045 × patience, 0.03, 0.95)
```

## 9. Comebacks
A sale with undisclosed mechanical or serious faults:
```
P = 0.38 + 0.18 × n,  refund = price × U(0.35, 0.70),  reputation -= 6 + 4n
```
due 3–13 days later. Not knowing is not a defence, which is the argument for
paying for an inspection.

## 10. The business
- Floorplan: 0.075% a day — 27% a year — charged on the balance every morning.
  Borrowing room is `netWorth × 1.8 - debt`.
- Pitches: yard 3 slots £22/day → arches 6 → retail park 11 → high road 18 →
  flagship 28 at £520/day, with footfall from 0.86 to 1.70.
- Staff: appraiser, mechanic, sales, detailer, three levels each, two weeks'
  wages up front.
- Net worth is cash plus stock at trade minus debt. It is the only score.

## 11. Screens
Lot · Buy (auction / private) · Auction · Car · Enquiries · Deal · Market ·
Office · Day end

## 12. The art
Eight silhouettes drawn in a 220×100 unit space: bumper, bonnet, windscreen,
roof, rear screen, tail, with arches cut into the body and the wheels drawn
into them. Paint comes from the car's colour, damage from its faults — a dent
is a radial shadow on the rear door, rust is speckle from the sills, a
mismatched panel is the same colour in the wrong shade. No images ship with the
game.

## 13. Out of scope for v1
Finance and part-exchange for the customer, a second site running itself,
staff with names and moods, auctions against other players.
