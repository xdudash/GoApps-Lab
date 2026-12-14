# Flags — specification

## 1. What this is
A knowledge-speed trainer. Twenty questions, one clock, wrong answers cost
seconds rather than ending the run.

## 2. Core loop
1. A question appears with four options.
2. The clock has been running since the first question and does not stop.
3. A tap answers and the next question appears immediately — no confirmation,
   no transition longer than 120 ms.
4. A wrong answer flashes the right one for 400 ms and adds five seconds.
5. After twenty questions the total time is the result.

## 3. Dataset
All 195 UN member states plus commonly recognised territories. Per entry:
ISO code, name, capital, continent, flag, outline. Flags and outlines are drawn
from public-domain sources and shipped as SVG — no network fetch, no licensing
question, and they scale on every display.

A difficulty weight per country, seeded from how often it is answered wrongly
once real data exists; until then, by population rank as a stand-in.

## 4. Question generation
Deterministic from the seed. Distractors are the hard part and decide whether
the quiz is any good:
- One distractor from the same continent
- One with a visually similar flag, from a precomputed similarity table
  (colour histogram plus layout class: bands, cross, canton, emblem)
- One random, weighted toward countries of similar difficulty

A quiz whose distractors are random is trivial. The similarity table is the
product.

## 5. Scoring
```
total = elapsed + wrong * 5000                      // ms
score = clamp(1000 * (ceil - total) / (ceil - floor), 0, 1000)
```
with floor 38 s and ceiling 150 s, re-calibrated from real data. Accuracy is
`correct / 20` and is reported but not multiplied in — the penalty already
prices it.

## 6. Daily challenge
`seed = YYYYMMDD`: the same twenty questions in the same order for everyone,
one attempt. Result card: total time, wrong count, and the three slowest
answers with their times.

## 7. Screens
Home · Quiz · Result (total, per-question times, slowest three) · Stats
(per-continent accuracy and speed) · Settings

## 8. Monetization
Rewarded: review of the slowest answers. Interstitial: one per four runs.
Pro: continent drills, full history, no ads.

## 9. Analytics
`quiz_start {seed, type}`, `answer {iso, correct, ms}`,
`quiz_complete {total, wrong}`, `pb_achieved`, `daily_complete`

## 10. Technical notes
- Preload the next question's assets during the current one; a visible load
  between questions destroys the only thing being measured.
- Answer time is taken from the `pointerdown` timestamp, not from the frame that
  follows it.
- Option order is seeded, so the same daily quiz is identical for everyone down
  to the button positions.

## 11. Out of scope for v1
Head-to-head live races, user-made quizzes, languages beyond English.
