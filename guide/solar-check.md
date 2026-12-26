# How closely does the modeled shadow match?

A one-metre post gives a useful sense of scale. Across the sampled times when both calculations put the Sun at least 5° above the horizon, **the two predicted shadow tips were within 2.43 mm of each other in at least 95% of samples**. This measures agreement between two calculations. The published outdoor experiments below provide a separate check.

## Three outdoor measurements

[Kevin Krisciunas's gnomon experiments](https://people.it.tamu.edu/~kevinkrisciunas/gnomon.html) report fitted minimum shadow lengths for vertical sticks. We used the map coordinates he provided, independent of the coordinates he derived from the shadows. We sampled every minute of each local day at its midpoint and took the shortest modeled shadow.

| Site and local date | Stick | Published minimum | Shadebell | Model minus published | SPA |
|---|---:|---:|---:|---:|---:|
| South Bend, 2006-09-03 | 635 mm | 431.30 mm | 433.03 mm | +1.73 mm | 433.06 mm |
| College Station, 2006-11-12 | 633 mm | 704.99 mm | 713.43 mm | +8.44 mm | 713.52 mm |
| College Station, 2007-09-24 | 632 mm | 379.80 mm | 381.94 mm | +2.14 mm | 381.97 mm |

The largest difference was **8.44 mm**. The experiments locate the end of the dark shadow, which depends on the Sun's upper edge. Both calculations project the center of the Sun onto a level surface and omit atmospheric refraction. For scale, adding the published solar radii to the modeled elevations gives 428.74, 706.70 and 377.96 mm. This separate calculation illustrates the effect of choosing an edge. Shadebell uses the center throughout.

These three published fits come from two sites. They do not establish a bound on outdoor error or validate a table's shaded area, the timing of a shadow edge or a particular layout.

## Independent position check

The reference uses [pvlib's implementation of the Solar Position Algorithm (SPA)](https://pvlib-python.readthedocs.io/en/stable/reference/generated/pvlib.solarposition.spa_python.html). We first reproduced the apparent zenith and azimuth in [NREL's worked example, Table A5.1](https://docs.nlr.gov/docs/fy08osti/34302.pdf#page=37) within 0.00001°. For the comparisons we used sea-level geometric elevation, zero pressure and pvlib's [monthly estimate of the time-scale difference ΔT](https://eclipse.gsfc.nasa.gov/SEcat5/deltatpoly.html). Both calculations approximate UT1 with UTC. Future values are estimates.

We compared east, north and up unit vectors. The angle between the two vectors remains meaningful even when the Sun is nearly overhead and a small displacement changes its compass bearing sharply.

- **163,968 directions** from 16 latitude/longitude pairs, including ±89.9° latitude and both signs of 180° longitude, over 427 dates and 24 UTC hours. Each hour was sampled at 00 minutes and 30 seconds. The grid covers March 20, June 21, September 22 and December 21 in every year from 2000 through 2099, every leap day in that interval, and both end dates.
- **Angular separation** had a median of 0.003748°, a 95th percentile of 0.007915° and a maximum of 0.012888°. This includes night. The largest absolute difference in elevation was 0.012798°.
- **Ten samples crossed the 5° cutoff** in only one calculation. For example, on 2026-09-22 at 05:00:30 UTC, 66.56° N, 25° E, Shadebell gave 5.002620° and SPA gave 4.994209°. Minute eligibility can change close to this threshold.

| Minimum elevation in both models | Samples | Tip displacement, p95 | Maximum |
|---|---:|---:|---:|
| 5° | 69,793 | 2.421 mm | 19.883 mm |
| 15° | 54,793 | 0.763 mm | 3.077 mm |

The tip displacement is the horizontal distance between the two predicted endpoints for a one-metre vertical drop. It scales with height. Low sun magnifies angle errors, and neither calculation knows how accurately the site was measured.

## Reproduce the check

Run from the repository root with Node.js 24 and a clean Python 3.14 environment. Python is only needed for this optional comparison.

```sh
python -m pip install pvlib==0.16.2 numpy==2.5.5 pandas==3.1.2
python tests/solar-audit.py src/sun.js
```

The script generates its reference before loading the application. Add `--reference-only` to skip the application entirely. Its 0.05° regression threshold is a test setting. All reported errors above are measured on this sample.

Tested source `src/sun.js` SHA-256 `464574652b05be3f5d8a9a75329d44b715ed28d287d6d1caf8d4d3e1ea31b892`.
