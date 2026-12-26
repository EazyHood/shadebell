# Independent tabletop area checks

Run from the directory containing `geometry.py`. Use Python 3.14 with Shapely 2.1.2 and Node 24. The executable may be called `py` on Windows. Supply the actual ES module path as the first argument for the comparison.

```sh
python -B geometry.py
python -B geometry.py /path/to/src/shape.js --save comparison.json
```

The first command checks the reference in isolation. The second runs the same fixtures against `covered(table, blocks, ray)`. An exit code of 1 indicates at least one discrepancy or a failed check. The report identifies the module and the inputs by SHA-256. It includes up to five failing inputs for replay. Run with Python assertions enabled.

## What the check measures

The denominator is the complete area of a horizontal tabletop. Each opaque rectangular solid is projected onto that plane from its upper corners and its corners level with the table. A solid ending at or below the plane contributes zero. The projection of a convex solid is the convex hull of the projected corners. Shapely passes these hulls to GEOS for a union and intersection with the table. There is no pixel grid or Monte Carlo sampling in the area calculation. Double precision rounding still applies.

The acceptance criterion is a finite fraction in [0, 1] and absolute error at most 1e-9 of the full table. This is a numerical test tolerance. It does not describe the accuracy of a real-world shade prediction.

## Cases that expose incorrect calculations

- A table spans [8, 10] on both axes at 1 m. With ray (1, 0), a 7 m solid covering [4, 5] × [8, 10] shades the whole table. Its roof alone lands beyond the far edge. A test using only the roof would report zero.
- With ray (1, 1), a 3 m solid covering [7, 8] × [7, 8] casts a diagonal band that misses two triangles of area 0.5 m² each. The shaded fraction is 3/4.
- In the overlapping shadows case, the projected strips cover 1.5 and 2.25 m², including 1 m² covered twice. The union is 2.75 m², or 11/16 of the tabletop.

The suite consists of 224 formula-based checks and 1,024 seeded scenes with related transformations. A quarter turn, a common translation, a common elevation change, and reversing the order of blocks should preserve area. Lowering or raising the blocks by 0.15 m should change coverage monotonically or leave it unchanged. The 7,289 evaluations include transformations of the same scenes. They are not 7,289 independent field measurements.

The fixture seed is 20261226. The reference was prepared from the geometry contract before testing the application. These synthetic scenes exercise geometry only. Solar coordinates, weather, measured dimensions, scheduling and user interactions fall outside this test.

## Additional check along rays

After the first comparison, a second calculation verified the worst discrepancy in each group, all 224 formula-based checks, and every 64th original seeded scene. The selected cases overlap. The 246 checks form a subset of the original 7,289.

```sh
python -B rays.py /path/to/src/shape.js comparison.json
```

This method uses rational arithmetic on the exact binary inputs. It intersects each rectangle directly with lines parallel to the light, without projecting a polygon. For each line, a block upstream casts shade from the table entry up to a calculable endpoint. The furthest endpoint gives the combined coverage on that line. Between changes in endpoint order the covered length varies linearly, so its midpoint times the interval width gives the exact integral.

## Observed result

For module SHA-256 `69854b6297ee0080e43b55d2fb85d9e299536e7128c0e98f6e959d56514f320c`, all 7,289 evaluations met the tolerance. The largest absolute discrepancy in `comparison.json` was 7.48 × 10⁻¹³ of the tabletop. All 246 rational checks in `rays.json` also passed. The largest discrepancy there was 7.59 × 10⁻¹³ on the same translated scene. Observed errors are specific to these fixtures.
