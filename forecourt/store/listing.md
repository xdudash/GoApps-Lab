# Forecourt — App Store listing

Ready to paste into App Store Connect. Character counts are against Apple's
limits and were checked, not estimated.

## Name (21/30)

```
Forecourt: Car Dealer
```

**Availability is not verified** — check it before creating the record.

## Subtitle (28/30)

```
Every cheap car hides a bill
```

## Promotional text (113/170)

```
Twenty-two things can be wrong with a car and most of them are invisible. An inspection costs ninety-five pounds.
```

## Keywords (91/100)

```
car dealer,dealership,tycoon,auction,business,trade,used cars,garage,management,economy,sim
```

## Description

**On the pitch**
- A live auction hall: reserves, rival bidders, a buyer's fee, and the walk-away
- Private sellers who start at retail money and come down slowly
- Twenty-two faults, a workshop with bays, and bills that take real days
- Eight kinds of buyer who haggle, spot things, walk out, and come back

**In the deal**
- Part-exchange: value their car, set the allowance, live with what you took in
- Finance over 48 months — it widens who can buy and pays you commission
- Tell them what is wrong and it costs you less than being caught

**Over a career**
- Four skills with five tiers each, and every tier moves a number
- Twenty-four achievements, every one of them paying real money
- Five pitches to grow into, staff to hire, a floorplan to service
- A market that moves by month, with news that explains why

```
A car dealer makes money in the gap between what the trade pays and what the
public pays. It is about a quarter of the price — and every single thing in
this game is trying to take it off you.

YOU CANNOT SEE WHAT YOU ARE BUYING
Every car has faults. The dents are obvious. The clutch, the flywheel, the
cooked battery pack and the rust under the sills are not. A walk-round shows
you what anyone can see; an inspection costs ninety-five pounds and finds about
four fifths of the rest. That gap is the game.

A LIVE AUCTION WITH PEOPLE IN IT
Rival bidders value each car off what they can see, push to their own limit and
then stop. A lot that goes cheap went cheap for a reason, and you have about
fifteen seconds to decide whether you know what it is.

FIX IT, DECLARE IT, OR HOPE
Repairing a fault costs you once. Putting it in the advert costs you less than
being caught with it. Saying nothing costs you nothing at all — until the car
comes back weeks later with a refund attached and takes your reputation with
it. All three are playable. One of them builds a business.

THE CLOCK IS ALWAYS RUNNING
Rent, wages, advertising and floorplan interest come off every morning, so a
car that will not sell is costing you money while you sleep. Price it ten per
cent over the market and the phone stops ringing.

A MARKET THAT MOVES FOR A REASON
Eight classes of car, each with its own demand, drifting daily and shoved
around by the news: a fuel spike, a cold snap, a rate rise, a scare story about
battery replacements. You can read it, and trade against it.

FROM A BACK YARD TO A SHOWROOM
Five pitches, workshop bays, four kinds of staff, and a floorplan that will
lend you rope. Net worth is the only score.

EVERY CAR IS DRAWN, NOT PHOTOGRAPHED
Eight silhouettes, the paint it was sold in, the dents where it really got
them, rust creeping up from the sills. No two cars on your pitch look alike.

NO ADS, NO ACCOUNT, NO INTERNET, NO TIMERS
Nothing is collected and nothing is uploaded. There is no energy bar and no
waiting. It works on a plane.
```

## What's New (first release)

```
First release. Auctions, private sellers, inspections, a workshop, a market
that moves with the news, and cars that come back if you were not straight
about them.
```

## Category

- Primary: **Games → Simulation**
- Secondary: **Games → Strategy**

## Age rating

**4+.** No violence, no gambling (the auction is a purchase, not a wager), no
purchases active, no data collection. The marques are invented.

## App privacy — Data Not Collected

| Question | Answer |
| --- | --- |
| Does the app collect data? | **No** |
| Third-party SDKs | None |
| Tracking | None |
| Account required | No |

## Export compliance

`ITSAppUsesNonExemptEncryption` = `false`.

## Support and marketing URLs

- Support: `https://naoberuky.com/dev`
- Marketing: same
- Privacy policy: required even for "no data collected" — needs a page before
  submission.

## Review notes

```
No account and no network access — the app works offline.

The loop: tap Buy for the auction or the private ads, bid or haggle, then open
the car from the Lot to inspect it, repair it, valet it, declare its faults and
price it. "Finish the day" generates enquiries; each one is a short
negotiation. Progress is saved on the device.

There are no in-app purchases and no advertising SDK. Money in the game is
fictional and there is no wagering: auction lots are bought outright.

All vehicle marques and models are invented. No real manufacturer is named or
depicted.
```

## Screenshots

`screenshots/` holds seven at 6.9" (1320×2868) and the same seven at 6.5"
(1242×2688), generated from the real build by `capture.mjs` and `compose.sh`.

## What is still missing before this can be submitted

1. **The name is unverified**, and there is no privacy-policy page yet.
2. **It has never been compiled.** The Xcode project in `../ios` was written by
   hand and has not been opened.
3. **Nobody outside the team has played it.** For this game the gate is not the
   first ten seconds — it is whether a tester reaches day three and understands
   why they are losing money.
4. **No localisation.** The writing is the product here more than in the arcade
   games, and a machine translation would wreck it.
