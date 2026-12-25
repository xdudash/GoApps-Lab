# Spiral — rules and numbers

## World
- Heights are in rings: ring i's top is at i + 1, the crown at 0, the gold pad
  at (ring count + 1). Down is positive.
- 12 segments per ring: 0 stone, 1 gap, 2 dark. Ring rotation = tower angle
  + the ring's own angle (which changes at `spin` rad/s for turning rings).
- The ball sits at the front of the tower (angle π/2) and moves only
  vertically: gravity 24 rings/s², bounce speed √(2·24·0.6) (a bounce rises
  0.6 of a ring), top falling speed 13 rings/s.
- A drag of dx css pixels turns the tower by dx · 2π·1.1 / screen width.

## Contact
- On crossing a ring's height while falling, the segment under the ball
  decides: gap → pass, stone → bounce, dark → the run ends.
- After 3 passes in a row the ball is alight: the next ring it touches
  shatters (stone or dark), scores 50 and the count restarts at 1.
- Score: pass = 10 × rings in a row; shatter = 50; pad = 100.
- Stars: bounces / rings ≤ 0.45 → 3, ≤ 0.9 → 2, else 1.
- Coins: score / 40 + 3 per shatter; a clear adds 15 + 8 × stars + min(30, n);
  the first daily clear of the day adds 50.

## Generator (level 11+)
- Seeded by `spiral-level-n`; d = min(1, (n − 10)/50); rings = min(44, 20 + (n − 10)/2).
- Gap 3 wide with probability 0.55 − 0.35d, else 2 (1 wide from d > 0.45,
  18%); two gaps 20% from d > 0.2; dark segments 1–4; turning rings
  12% + 33%·d at 0.5–1.8 rad/s; a stack of three aligned gaps 12–18%.
- Fairness pass (also applied to the daily): every ring keeps a gap; for two
  still rings in a row, no dark segment within one segment of the gap above;
  at most 4 dark segments.
