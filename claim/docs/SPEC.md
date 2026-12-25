# Claim — rules and numbers

## Grid and movement
- The island is an N×N grid (38–63 tiles). Tiles are sand, rock or water;
  "round" islands are cut by a superellipse so the corners are sea.
- Every block moves one tile at a time: player 6.4 tiles/s, rivals
  5.3–6.6 tiles/s by cunning. Turns are queued (up to two) and applied at the
  next tile; reversing is ignored.
- You start on a 5×5 patch with rounded corners (21 tiles).

## Trails and claims
- A tile you enter that is not yours gets your trail.
- Entering your own land with a trail out: the trail becomes land, then a
  flood fill from the island's border marks everything reachable without
  crossing your land; every sand tile it did not reach becomes yours. Rival
  land inside the loop changes hands; a rival left with no land is cut down.
- Entering any tile with a trail on it cuts down the trail's owner (yourself
  included). Two heads on one tile: the one standing on its own land survives,
  otherwise both go.
- Rock, water and the edge of the island end the round for whoever hits them.

## Rounds
- Percent = tiles owned / sand tiles on the island.
- Goals: claim (pct), ko (n), top (lead at the bell), score (daily: best %).
- Stars: claim/ko by time left (≥45% → 3, ≥20% → 2, else 1); top by lead over
  second (≥8 points → 3, ≥3 → 2, else 1).
- Coins: win 20 + 10×stars + min(40, 2n); gems ×5; KOs ×5; loss half the best
  percent; daily best percent + 40 for the first finish of the day.

## Generator (island 11+)
- Seeded by `claim-level-n`; difficulty d = min(1, (n−10)/45).
- Size 48 + 12d (+0–3), rivals 7–10, cunning 0.55 + 0.4d, goal rotates
  claim / claim / top / ko, 1–5 rocks or lakes kept off the landing area.
