# Forecourt — the numbers

Every figure the game runs on, in one place, so a balance change is a change to
a line here and not a hunt through nine modules.

## Money

| | |
|---|---|
| Starting cash | £24,000 |
| Floorplan rate | 31% a year at Finance 0, 9% at Finance 20, charged daily |
| Borrowing room | net worth × (1.6 + 0.06 × Finance level), less what is owed |
| Trade sale | 81% of trade value, instantly |
| Inspection | £95 |
| Register check | £50 at Register Access 0, £8 at 20 |
| Finance commission | 5.5% of the price, at 12.9% APR over 48 months |

## Time

| Action | Hours |
|---|---|
| Research a market value | 2 |
| Handover paperwork | 2 |
| Photograph a car | 1.5 (0 with a valeter) |
| Valet | 3 (0 with a valeter) |
| Inspect a car on the pitch | 1 |
| Retrofit one item | 2 |
| Collection | 3 to 60, by distance and method |

## You

Stress rises 0.95 an hour while the gate is open. Energy falls 1.5. The night
gives back `(24 − open hours) × 1.45` of stress and `× 2.0` of energy, so a day
that ends at six recovers fully and one that ends at eleven does not.

Sharpness is `max(0.72, 1 − stress/100 × 0.20 − tired × 0.16)` and applies to:

- the width of your valuation band, as `spread × (2 − sharpness)`
- what a buyer will agree to, as `1 − (1 − sharpness) × 0.30`
- how much of a car's trouble an inspection finds

It does **not** apply to footfall.

## Cars

Condition `= 100 − faults × 115 − age × 1.4 − miles / 9000`, clamped 8 to 99.

Equipment is drawn per car: an item fitted to a share `1 − rare` of cars of its
day appears with probability `(1 − rare) ^ (2.3 − lift × 2.4)`, where `lift`
combines trim, price bracket and year, capped at 0.80. Fitted equipment is
worth `1 + 0.19 × (1 − e^(−Σv / 0.19))` on the value — up to about a fifth, and
flattening, because no amount of equipment turns a cheap car into a dear one.

## Buying

| | |
|---|---|
| Asking price | retail × (0.72 + seller firmness × 0.34) × distance discount × noise |
| Distance discount | `1 − min(0.13, km / 7000)` |
| Seller's floor | asking × (1 − (0.04 + (1 − firmness) × 0.26)) |
| Haggling moves the floor | by `(0.04 + 0.0105 × level) × sharpness` |
| Patience | `2 + firmness × 3` offers before they stop talking |
| Recorded damage | major ×0.70, minor ×0.90 on value |
| Part-exchange | 38% of buyers, worth 28–70% of what they are buying |

## Selling

Enquiries per hour, while open:

```
0.026 × cars for sale
     × Advertising
     × (1 + photographed share × Photography)
     × (1 + valeted share × Detailing × 1.6)
     × (0.25 + 1.05 × reputation / 100)
     × (sales staff ? 1.22 : 1)
     × Business Management
```

A buyer's ceiling is retail × their type's multiplier × what the advert admitted
× Showroom Talk × photographs × valet × staff × tiredness × noise, lifted 8.5%
if they are buying on finance.

Declaring a fault costs 60% of its hit. A buyer finding it costs 125%, and
leaves a debt: undisclosed faults worth more than 0.035 in total may bring the
buyer back within 36 to 436 hours, at `0.30 + weight × 0.9 − reputation / 400`,
for a refund of 35–70% and a reputation hit of `2.4 + 1.4n`.

## Repairs

A fault's `cost` is a retail quote. A dealer pays `× 0.36` of it. Across all
twenty-two faults that returns about £1.30 of value per £1 spent — worth doing,
and not free. If this ever drops below £1 the workshop becomes decoration and
the correct play becomes selling everything broken.

## Pitches

| | Spaces | Rent | To move in | Bays |
|---|---|---|---|---|
| The old yard | 4 | £640 | — | 0 |
| Railway arches | 7 | £1,700 | £14,000 | 1 |
| Retail park | 12 | £4,200 | £52,000 | 2 |
| High road | 19 | £8,700 | £142,000 | 3 |
| Flagship showroom | 30 | £15,600 | £340,000 | 5 |

## Skills

Level `n` of a skill costs `round(base × step^n / 50) × 50`. Market Sense from
nothing to twenty costs about £145,000, which is what money is for once there
are cars on the pitch.
