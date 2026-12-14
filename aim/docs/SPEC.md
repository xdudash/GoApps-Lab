# Flickshot — Aim Trainer

**Working title:** Flickshot
**App Store title (proposed):** `Flickshot — Aim Trainer`
**Bundle id (proposed):** `com.goappslab.flickshot`
**Platforms:** Web first, then iOS (Flutter)
**Studio:** GoApps Lab

> The working title still needs a trademark and App Store availability check
> before the store record is created. "Aim Lab" and "Aimpoint" are taken and
> must not be used.

---

## 1. What this is

A touch aim trainer. Not a game with levels — a trainer with a measurable
personal curve, the same way a running app measures pace.

The product exists because there is real, continuous search demand
(`aim trainer`, `reaction test`, `aim practice`, `reflex test`) coming from the
FPS audience, and the mobile supply against that demand is weak. This is the
only direction in the studio's shortlist where organic traffic can be expected
without paid user acquisition.

### What makes it not a clone

Existing mobile "aim trainers" are tap-the-dot toys with a score counter. This
one treats the user as an athlete:

- Every input is timestamped to the millisecond and kept.
- Every run produces a decomposed result: reaction, travel, precision, consistency.
- Progress is shown as a trend over weeks, not as a single high score.
- Ranks are derived from the global distribution, not from arbitrary thresholds.

## 2. Core principles

1. **Latency is the product.** Input is read on `pointerdown`, never on click or
   release. Nothing animates between the press and the hit registration.
2. **No run is wasted.** Every attempt is recorded and contributes to statistics,
   including abandoned ones.
3. **No randomness the player can blame.** Target sequences are generated from a
   seed; the same seed always produces the same run.
4. **No ad inside a run.** Ads exist only between runs, never during.

## 3. Modes

Five modes. Each measures a different component of aim.

### 3.1 Gridshot — speed
- A play area holds **3 simultaneous targets**, positioned on an invisible grid.
- Hitting a target removes it and spawns a new one in a free cell.
- Duration: **60 s**.
- Primary metric: **targets per second**. Secondary: accuracy.

### 3.2 Flick — travel speed
- **One** target at a time, at a random position, after a random 200–600 ms delay.
- Primary metric: **mean flick time** = ms from spawn to hit.
- Secondary: travel efficiency = straight-line distance / actual path length.
- Duration: **30 targets**.

### 3.3 Track — stability
- A single target moves continuously along a smoothed random path.
- The player holds a finger on it. Score accumulates only while the touch point
  is inside the target.
- Primary metric: **time on target, %**.
- Duration: **45 s**.

### 3.4 Switch — target switching
- **Two** targets, alternating. Hitting the wrong one costs the combo.
- Primary metric: **switches per second**.
- Duration: **60 s**.

### 3.5 Filter — discrimination
- Targets spawn in two colours. Lime targets must be hit; red targets must not.
- A red hit is a penalty and resets the combo.
- Primary metric: **reaction time with error rate**.
- Duration: **60 s**.

## 4. Scoring

### 4.1 Per-run score

Each mode produces a raw primary metric. That metric is mapped to a **0–1000
Aim Score** via a per-mode reference curve so that scores are comparable across
modes:

```
score = clamp(round(1000 * (metric - floor) / (ceiling - floor)), 0, 1000)
```

Reference points (to be re-calibrated from real data after launch):

| Mode | Metric | floor (score 0) | ceiling (score 1000) |
|---|---|---|---|
| Gridshot | targets/s | 0.40 | 2.60 |
| Flick | mean flick ms | 1400 (inverted) | 420 (inverted) |
| Track | time on target % | 20 | 92 |
| Switch | switches/s | 0.35 | 2.20 |
| Filter | reaction ms, error-adjusted | 900 (inverted) | 340 (inverted) |

Accuracy acts as a multiplier, never as a separate score:

```
final = score * (0.55 + 0.45 * accuracy)
```

A fast, sloppy run scores below a slightly slower, clean one. This is
deliberate — rewarding spray is what makes the existing apps feel pointless.

### 4.2 Rating and ranks

The profile rating is the **mean of the best score in each of the five modes**.
A mode never attempted counts as 0, so the rating pushes the user to train the
weak component rather than farm the strong one.

| Rank | Rating |
|---|---|
| Bronze | 0–199 |
| Silver | 200–349 |
| Gold | 350–499 |
| Platinum | 500–649 |
| Diamond | 650–779 |
| Master | 780–889 |
| Grandmaster | 890–1000 |

Ranks are shown with the exact rating, never only as a badge — the number is
what the user comes back to move.

## 5. Daily challenge

- One fixed sequence per calendar day, identical for every player worldwide,
  derived from `seed = YYYYMMDD`.
- One attempt per day. No retries, no rewarded retry.
- The result is a shareable card: rank among the day's players, score, and a
  compact glyph strip encoding each target's reaction time.

The daily challenge is the **primary organic growth mechanism**. A fixed,
identical, shareable daily result is the only growth loop that has been shown to
work without a user-acquisition budget.

## 6. Statistics

Stored locally, synced later.

Per mode:
- Full run history: timestamp, score, accuracy, primary metric, seed
- Best, mean of last 10, trend over the last 20 runs
- Reaction-time distribution as a histogram, not an average

Per profile:
- Rating and rank history
- Component breakdown as a five-axis radar: speed, travel, stability,
  switching, discrimination
- Training streak

## 7. Screens

1. **Home** — rating, rank, radar of the five components, daily challenge entry, streak
2. **Modes** — the five modes with personal best on each
3. **Pre-run** — mode rules in one line, duration, Start
4. **Run** — play area only; timer, score, combo; nothing else
5. **Result** — score, breakdown, comparison with personal best, trend sparkline, Retry
6. **Stats** — per-mode history, histograms, trends
7. **Leaderboard** — daily challenge and all-time per mode
8. **Settings** — sound, haptics, target size, crosshair style, remove ads, privacy

## 8. Monetization

- **Rewarded video:** detailed per-run analysis (shot map, path replay) and an
  extra daily training slot. Never required to play.
- **Interstitial:** between runs, capped at one per four runs, never after a
  personal best.
- **Subscription (`Pro`):** full history beyond 30 days, all statistics, custom
  training routines, no ads. Trainers monetize through subscription far better
  than casual games monetize through ads — this is the main revenue line, not
  a side one.
- **No pay-to-win.** There is nothing to win.

## 9. Analytics events

```
session_start, session_end
mode_start      { mode, seed }
mode_complete   { mode, score, accuracy, metric, duration }
mode_abandon    { mode, elapsed }
daily_start, daily_complete { score, rank_percentile }
pb_achieved     { mode, score, previous }
ad_shown        { placement }   ad_reward_earned { placement }
paywall_shown, purchase_started, purchase_completed
```

## 10. Technical notes

### Web
- Vanilla JS, no framework. Canvas 2D for the play area, DOM for the shell.
- `touch-action: none`, `pointerdown` with `event.timeStamp` for timing.
- Seeded PRNG (mulberry32) shared with the iOS build so sequences match.
- `localStorage` for history; the schema is versioned from day one.

### iOS
- Flutter, `CustomPainter` for the play area.
- `google_mobile_ads`, StoreKit via `in_app_purchase`.
- Precise input timing via `Listener` with `PointerDownEvent.timeStamp`.
- Haptics via `HapticFeedback.selectionClick` on hit, `heavyImpact` on miss.

## 11. Out of scope for v1

- Real-time multiplayer duels
- Account system and cloud sync
- Custom routine builder
- Android
