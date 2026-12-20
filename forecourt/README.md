# Forecourt

A used-car dealership for iOS, built web-first. You buy cars from people who
know what they have, get them home, put them right or say what is wrong with
them, and sell them to people who do not want to pay what you want.

```
web/            the game, as ES modules
  js/
    rng.js        seeded random, so a run can be replayed
    data.js       segments, marques, models, trims, colours, faults, buyers
    kit.js        thirty-seven items of equipment, and which cars carry them
    spec.js       engine, fuel, power and generation, derived rather than tabled
    valuation.js  what a car is worth, and what work on it costs
    cars.js       making a car, and finding out what is wrong with it
    market.js     demand by segment, drifting month by month
    world.js      fifteen cities, six ways to collect, seven kinds of seller
    clock.js      hours, working days, stress and energy
    skills.js     sixteen skills, twenty levels each, and what they unlock
    art.js        every car drawn from its proportions; no image files ship
    audio.js      a handful of tones
    sim.js        the game. No DOM, so the harness plays the same code
    app.js        the screen. Decides nothing
build/          the same game as one file: what gets published
ios/            an Xcode shell serving the build over a custom URL scheme
store/          listing, ASO, and ten screenshots in two sizes
tools/
  balance.mjs   plays thousands of days by machine and prints what wins
  bundle.mjs    builds build/index.html
docs/SPEC.md    every number in one place
REPORT.md       where it stands
```

## Running it

```sh
python3 -m http.server 8788     # from the repo root
# then open http://127.0.0.1:8788/forecourt/web/
```

## Checking it

```sh
node tools/balance.mjs 150 25   # the strategies, and what each is worth
node tools/bundle.mjs           # the single-file build
node store/screenshots/capture.mjs   # screenshots, by playing the game
```

The harness matters more than it looks. It found that every repair in the game
lost money, that valeting changed the picture and no number, and that a
seventeen-hour day produced exactly as many enquiries as a ten-hour one. None
of those would have been visible by playing it.

## The rule the game is built on

Being straight has to be the better strategy, and the numbers have to say so
rather than the text. The harness keeps a control — a strategy identical to the
honest one in every line but whether it declares a fault — and the honest one
currently wins by 2.22×. If that ever inverts, the game is telling players to
lie, and it is wrong.

Watch what the harness is measuring, as well as what it says. Judged on net
worth alone this looked inverted for a while, because the harness spends spare
cash on training and the strategy earning most therefore held least at the end.
Money turned into capability has left the books, not the business.


## The story and the group

Eight chapters (`web/js/empire.js`), each a letter and a deadline: Ray's yard,
Victor Crane's offer, the first branch, three towns and a head office, a
manufacturer franchise, ten branches, the stock market, and buying Crane Motor
Group. Crane is the reason to grow: every month he takes a little more of the
footfall, and every missed deadline puts him in another town.

The group is run monthly: branches in fourteen towns in four formats (lot,
showroom, car supermarket, motor village), each with a manager you hire;
seven head-office teams; eight franchises; flotation; the takeover. Group value
is net worth plus two years of profit, and the ranks run to a billion.

`node tools/campaign.mjs [years] [runs] [lazy]` plays the whole story by
machine. A plain bot finishes in about 26 game months at £60–80m; the `lazy`
control that never opens a branch stalls at about £2m with Crane taking 16%.
