# How the shade score is made

Imagine a 1.8 × 0.8 m reading table in the schoolyard. Just after the first bell its left edge catches the sun. Near the end of the break most of the books are in direct light. A shadow at the center would tell only part of that story.

## What is measured

The quantity is the **fraction of a level rectangular tabletop in the geometric shadow of the entered blocks**. For each of two breaks Shadebell averages that fraction over the midpoint of every clock minute. The main score is the smaller of those two averages. Each group gets its own average regardless of the length of its break.

The built-in layouts are fictional. All the figures below refer to the Santa Marta example on May 25, 2027, UTC−05:00. Coordinates are 11.24° north and 74.2° west. The yard is 22 × 15 m, its top edge faces north and the table is 0.75 m high. Each block is modeled 0.30 m shorter than entered for the main results.

| Keep or move | 09:00–10:00 | 14:00–15:00 | Lower | Mean of two breaks | Distance |
|---|---:|---:|---:|---:|---:|
| A, Mural | 75.7% | 0% | 0% | 37.8% | 0 m |
| B, Atrio | 37.3% | 44.7% | 37.3% | 41.0% | 0 m |
| C, Café | 0% | 88.8% | 0% | 44.4% | 0 m |
| A to B | 75.7% | 44.7% | 44.7% | 60.2% | 7.701 m |
| A to C | 75.7% | 88.8% | 75.7% | 82.2% | 11.5 m |

The best fixed choice is B. Going from A to C increases the lower average by **38.4 percentage points** in this example. The least shaded minute is a separate measurement. At 09:59:30 only **39.9%** of the tabletop at A is shaded. The [CSV](../examples/minutes.csv) contains the unrounded inputs to this table to ten decimal places. To reproduce the first result, filter `break` to 1, average `A_low_fraction` and multiply by 100. Repeat for break 2 and `C_low_fraction` to check the moving plan. The `placed` column identifies the selected location for that minute.

## 1. Put the Sun in the drawing

The origin is the upper left corner. X increases to the right, Y increases down the plan. A block starts at its upper left corner. A spot locates the center of the table. The grid bearing is the clockwise angle from true north to the **up** direction on the plan. Table width follows X. Distances are in metres.

[The solar code](../src/sun.js) converts local time to UTC using the supplied offset for that date. It uses the U.S. Naval Observatory approximations for [solar coordinates](https://aa.usno.navy.mil/faq/sun_approx) and [mean sidereal time](https://aa.usno.navy.mil/faq/GAST), with a quadratic term in centuries. It computes a local east, north and up direction equivalent to the [altitude and azimuth transformation](https://aa.usno.navy.mil/faq/alt_az). UTC approximates UT1. The model omits atmospheric refraction, nutation corrections and the finite solar disk. It follows the geometric center.

The projected displacement per metre of vertical drop, for grid bearing θ and solar unit vector (E,N,U), is

```text
dx = (sin(θ) N − cos(θ) E) / U
dy = (cos(θ) N + sin(θ) E) / U
```

At bearing zero, a sun to the east casts shadows to the left. Samples start at half a minute after the opening bell and stop before the closing bell. A single break sample below 5° elevation disables the comparison for the whole plan. Any sample below 15° prompts a caution when scores are available. These are engineering limits chosen for the app. Shallow angles turn small input errors into long changes in shadow length. See [measurements and model comparison](solar-check.md).

## 2. Intersect the actual tabletop

[The polygon code](../src/shape.js) ignores blocks that end at or below the table plane. For each taller block it forms the convex hull of its footprint and its copy translated by the ray times the height difference. This is the shadow of a solid vertical prism at that plane. It clips each hull to the table.

Adding individual areas would double count overlapping shadows. Instead, vertical slices start and end at every polygon vertex or edge crossing. Inside a slice, boundaries are straight and maintain their order. The total length of the union of the shaded intervals varies linearly, so the midpoint length times the slice width integrates it. The calculation uses double precision. It skips widths up to 10⁻¹² m and snaps fractions within 10⁻¹³ of an endpoint. [Two area checks](../tests/geometry/README.md) compare that result against GEOS and a separate rational integral.

The scene is illustrative. The percentages come from this calculation even when WebGL is unavailable. The overhead view shows shadows on the ground. The small striped rectangle shows the tabletop resized to its frame. The Table cutaway hides the buildings for inspection. Books, pencils, window details and roof trim have no effect on the score.

## 3. Decide whether to carry the table

[The planner](../src/study.js) evaluates three heights per block. The lower height is the entered height minus the margin, clamped to zero. A taller solid contains its shorter version, so raising any block can only add shade. The all-short case is a lower bound for each plan when only heights vary independently within the margin. It gives no bound on errors in the position, time, orientation or shape of an obstacle.

With at most twelve candidate spots there are at most 144 ordered pairs. A stationary table can touch an edge but may not overlap a block. For a move, [the clearance check](../src/carry.js) expands each footprint by half the table on each side and tests the straight center segment against it. Even grazing contact rejects a move. An extra 10⁻⁹ m per side cushions the intersection test. The complete trajectory stays inside the convex yard if both endpoints fit. This checks only the rectangle moving without turning. The people carrying it, doorways, detours and available time require a separate check on site.

[Ranking](../src/plan.js) filters by center distance, allowing 10⁻⁹ m for arithmetic at the limit. The calculation maximizes the lower break average, then the equal-weight mean of the two, then prefers staying put, then a shorter carry, then alphabetical order. Ranking bins are 10⁻⁹ in fractional scores and metres. Displayed percentages round later. A move can win on the mean alone. The interface flags this tie. During the gap the clock holds the first spot and switches at the start of the second break. The gap contributes no samples or score.

## 4. Try to disprove the plan outside

Each field map uses the **entered** heights. The check time is 30 seconds into the middle minute, rounding the average of the two endpoint minutes down first. Use a horizontal tabletop aligned with the grid. Check the center and the four points set in 12% of the width and depth from their nearest edges. An asterisk marks a prediction that can flip within the height range. A separate one-metre vertical stick prediction helps check the compass and clock.

The field solver asks whether **one set of heights** could explain all recorded marks across both breaks. For each mark the ray towards the Sun gives the lowest height at which each block can intercept it. For each sun observation every intersected block must stay strictly below its threshold. A shadow observation requires at least one of its thresholds to be reachable under the height limits and all those strict upper bounds. If all can be reached, take the largest required height for each selected block, starting at its lower limit. Raising it to that value retains every sun condition and never removes a shadow. This gives a constructive witness. Unmarked points impose no condition.

In [the practice file](../examples/practice-marks.json), points 1 and 4 at A lie on the same line parallel to the east wall. At 09:30:30 both have a threshold near 5.11324 m on block 3. Its allowed heights run from 4.8 to 5.4 m. Either could be shaded, but this wall cannot shade just one of them at this instant. No other block can do so here. Recording shade at 1 and sun at 4 should trigger a warning. A passing check only establishes consistency at the marked points. It cannot verify an hour's average.

## Scope of a decision

The flat rectangular yard accepts solid, grid-aligned blocks and two non-overlapping breaks on a single date, separated by a gap. Enter one offset that applies to both. The program does not look up daylight saving changes. It assumes a fixed horizon, direct light and clear lines of sight outside those blocks. Trees, clouds, translucent materials, slopes, diffuse sky light and reflections are outside the calculation. It measures neither temperature nor UV exposure. Confirm conditions, permissions and the actual route on site before moving anything.
