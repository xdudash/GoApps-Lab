# Product backlog

Twenty candidates, all built to the same MVP definition below. The brief they
answer: arcade or skill rather than puzzle; competition against other people;
a theme people already search for; and big enough to feel like a product rather
than a weekend build.

Flickshot (`aim/`) is already in progress and is not repeated here.

## What "MVP" means in this repository

Every product on this list ships to the same shape before anything is added:

1. **One core mode**, hand-polished. Not three mediocre ones.
2. **A daily seeded run** — the same sequence for every player that day, one
   attempt, with a shareable result card. This is the growth loop; it is part
   of the MVP, not a later feature.
3. **Local statistics and a personal best** — a reason to open it tomorrow.
4. **A rank derived from the score distribution**, not from arbitrary thresholds.
5. **Web build first**, validated in a browser, then the Flutter port.

Anything else — shop, cosmetics, extra modes, subscription tiers — waits until
the prototype gate in `process.md` is passed.

---

## A. Reaction — who is faster

### 1. Standoff
Western quickdraw. Signal, then whoever fires first wins; firing early loses.
Opponents can feint to make you jump.
*Competition:* real-time duels over a socket, plus async duels against recorded
reaction times. *Search:* `reaction time test`, with a free "just test your
reaction" entry mode that converts into duels. *Cost:* lowest on the list —
playable core in two days. *Risk:* the whole product rests on how the shot feels.

### 2. Lights Out
The Formula 1 start procedure: five lights on, then out at a random interval.
Jump starts are penalised the way they are in the real sport.
*Competition:* ranked ladder plus published benchmark times to beat.
*Search:* `f1 reaction test` spikes every race weekend — rare case of a search
term with a recurring calendar. *Cost:* very low. *Risk:* thin on its own;
needs a progression layer around it.

### 3. Reflex Royale
A hundred players, five rounds of short reflex challenges, half eliminated each
round.
*Competition:* the entire product. Lobbies are filled with recorded runs from
real players, so no live synchronisation is needed.
*Search:* weak — growth comes from the shareable "top 3 of 100" result.
*Cost:* medium; five mini-rounds each need their own feel. *Risk:* one weak
round drags the whole thing down.

### 4. Benchmark
A polished mobile suite of the standard cognitive benchmarks: reaction, number
memory, visual memory, the chimp test, verbal memory.
*Competition:* percentile against the global distribution for every test.
*Search:* the strongest on the list. These tests have enormous steady web
traffic and no good mobile app. *Cost:* medium. *Risk:* overlaps Flickshot's
audience — decide whether this is a separate product or Flickshot's second act.

## B. Precision — how exact

### 5. Trace
Follow a line with a finger without leaving it. Narrower and faster each level.
*Competition:* ghost of the leader's run drawn alongside yours.
*Search:* `steady hand game`. *Cost:* low. *Risk:* can feel punishing rather
than satisfying; tuning decides it.

### 6. Halve
Cut a shape into two exactly equal halves with one swipe. Scored on the
percentage error, to two decimals.
*Competition:* everyone cuts the same shape each day; the leaderboard is a list
of error percentages. *Search:* `cutting game`. *Cost:* low — geometry, not
physics. *Risk:* needs many shape families to stay interesting.

### 7. Pour
Fill a glass to exactly the amount asked for. No markings, no second attempt.
*Competition:* same target volume for everyone daily, ranked by millilitres of
error. *Search:* `perfect pour`. *Cost:* low. *Risk:* charming but shallow;
lives or dies on liquid rendering and sound.

### 8. Curb
Reverse-park into a tight space; scored on the distance to the kerb in
centimetres and on time.
*Competition:* ghost replay of the best park on the same space.
*Search:* `parking game` is one of the largest casual search terms.
*Cost:* medium — car physics needs real tuning. *Risk:* enormous competition,
but almost all of it is arcade rather than precision.

### 9. Putt
Read the slope of a green, then sink the putt. The read is the skill; the
stroke is simple.
*Competition:* same green for everyone daily. *Search:* `putting`, `golf
practice` — small audience, high purchasing power. *Cost:* medium — the slope
simulation must be honest or the skill is fake.

## C. Sport with real rules

### 10. Darts
Real rules — 501, Cricket, Around the Clock — with a throw that is a genuine
skill: moving aim, narrow timing window.
*Competition:* darts is turn-based by nature, so asynchronous ranked duels need
no live connection at all. Leagues and seasons on top.
*Search:* `darts` is a stable worldwide term, strongest in the UK, the
Netherlands and Germany — exactly the paying markets. *Cost:* medium.
*Risk:* low; the rules have been proven for a century.

### 11. Trap
Clay shooting. Targets launch on a call, cross the screen, and must be led.
*Competition:* same launch sequence for everyone daily.
*Search:* `clay shooting`, `skeet`. *Cost:* medium. *Risk:* narrow audience,
but it overlaps the aim-trainer audience almost perfectly.

### 12. Spot
Penalty kicks and goalkeeping, one duel at a time.
*Competition:* asynchronous — your saved shot is replayed against another
player's keeper. *Search:* `penalty kick` is huge and global.
*Cost:* medium. *Risk:* the most crowded category here; only wins on feel.

### 13. Lane
Ten-pin bowling where spin and release point actually matter.
*Competition:* ghost of the best frame on the same lane condition.
*Search:* `bowling game`. *Cost:* medium-high — pin physics is the whole
product. *Risk:* physics quality decides everything.

## D. Speed of mind — searchable, subscription-friendly

### 14. Numbers
Mental arithmetic sprints with a difficulty curve that adapts to the player.
*Competition:* ranked ladder and a daily set identical for everyone.
*Search:* `mental math`, `math practice` — large, steady, and with parents as
buyers. *Cost:* low. *Risk:* feels like homework unless the presentation is
genuinely good.

### 15. Span
Memory span: digits, positions, sequences, growing until you fail.
*Competition:* percentile against the global distribution.
*Search:* `memory test`, `brain training` — a category where subscription
pricing is already proven. *Cost:* low. *Risk:* crowded by large brands, but
almost all of them are bloated.

### 16. Keys
A mobile typing speed test — words per minute on a phone keyboard, with duels.
*Competition:* same passage for everyone daily; head-to-head races.
*Search:* `typing test` is one of the largest non-game search terms there is,
and nobody owns the mobile version of it. *Cost:* low.
*Risk:* a phone keyboard may be too variable to rank fairly — worth testing
first, because if it works the traffic is exceptional.

### 17. Flags
Countries, flags and capitals at speed, scored on time rather than on being
right.
*Competition:* head-to-head races on the same question set.
*Search:* `flags quiz`, `countries quiz` — large and evergreen.
*Cost:* lowest content cost on the list. *Risk:* very crowded; wins only on
speed-of-play and ranking.

## E. Movement

### 18. Apex
Top-down drift time attack, one finger, where the goal is to beat your own lap
by three tenths.
*Competition:* the leader's ghost car drives alongside you.
*Search:* `drift`, `time attack` — one of the biggest game search terms.
*Cost:* medium-high — drift physics is the product. *Risk:* if the car feels
soft, nothing else matters.

### 19. Weave
One-finger traffic weaving, endless — but the traffic sequence is identical for
every player each day.
*Competition:* that fixed daily seed is the point. The genre died because every
run was a different roll of the dice; a fixed sequence turns it into a sport.
*Search:* weak; growth comes from the shared daily result.
*Cost:* low. *Risk:* the reframing has to be communicated clearly or it reads
as another endless runner.

### 20. Knot
Tie the knot shown in the diagram — real knots, from a simple bend to a bowline
— on a rope that behaves like rope.
*Competition:* fastest clean tie on the day's knot.
*Search:* `how to tie a knot` and its variants draw tens of thousands of
searches a month — a rare case of a game with organic traffic from outside
gaming entirely. *Cost:* medium-high; rope physics is the one part that will
not come out right on the first attempt. *Risk:* that physics.

---

## Picking order

Judged on organic traffic, build cost and how much of the result depends on one
hard technical part:

| Build first | Why |
|---|---|
| **Standoff** | Two days to a playable core; proves the duel loop for everything else |
| **Darts** | Real rules, natural async duels, paying markets, low risk |
| **Keys** | Exceptional search traffic, low cost — but test the ranking fairness first |
| **Benchmark** | The largest organic opportunity, if it does not cannibalise Flickshot |

Hold back until a duel product has shipped: Apex, Lane, Knot — all three are
one hard physics problem each, and that is the wrong risk to take twice at once.
