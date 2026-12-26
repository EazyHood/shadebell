# Independent schedule review

The executable checks the two-session decision contract on synthetic inputs. The test and reference results were fixed while the application module was absent. The reference was written from contract v1, SHA-256 `f242532cf1dbcb9dc47cd103bee372fea7f23bcdb01a5776bca360c57e1d1522`.

Run with Node 24 from this folder.

```sh
node check-pairs.mjs --reference-only
node check-pairs.mjs path/to/src/plan.js
```

The first command establishes the hand-worked examples and counts. The second imports the local module under test and verifies its SHA-256 is unchanged through the run. A failure emits its synthetic input, case ID and expected metric or selection. Each evaluation checks both the fixed and flexible choices.

## Reference and coverage

Every unordered pair of distinct indices produces both orders. Each index also contributes a stationary choice. The reference removes infeasible choices using the unrounded distance, then successively eliminates all losers for one criterion at a time. The selected indices must match exactly. Returned numbers must fall within eight times machine epsilon times the absolute expected metric, with exact zero and matching ranking bins.

| Group | Evaluations | Construction |
| --- | ---: | --- |
| Hand-worked | 28 | Both budgets, ties, duplicate centers, full precision, directional choices and ranking boundaries |
| Small grids | 81,756 | All ordered lists of 1–3 sites with replacement at (0,0), (3,0), (3,4), scores in {0, 0.5, 1} independently for each session and budgets of 0, 3, 4, 5 metres |
| Rectangle | 26,244 | All 6,561 assignments of the same scores to four corners of a 3 by 4 metre rectangle at the same four budgets |
| Seeded cases | 8,192 | From 1 to 12 sites, including duplicates, clustered scores and continuous scores |
| Transformations | 24,576 | The same seeded cases after reordering sites, reversing sessions or relaxing the movement budget |

Total of 140,796 evaluations including 17,750 with 12 sites. The reference constructs 4,386,711 ordered candidate pairs counted across evaluations before applying the budget. Reordering or swapping sessions preserves the rank through the distance criterion. Ties may legitimately choose different physical sites after reordering. Increasing the budget cannot worsen the highest ranked minimum in the quantized comparison.

## What the objective buys

Consider three synthetic sites on one line at 0, 10 and 12 metres. Their first and second scores are (64%, 64%), (100%, 10%) and (20%, 40%). Under a two-metre limit the unique highest mean is 70%, obtained by moving from the second to the third site. Its worse session receives 40%. The maximin choice stays at the first site and gives both sessions 64%.

The objective protects the lower of two session scores. A particular session or even the mean can fall when that minimum increases. Scores are equally weighted across sessions. All comparisons of minima, means and distances use nine decimal places for ranking. As a result a reported minimum of 0.59999999951 can tie 0.60000000049 and win on mean. A claim of strict improvement in raw values on every input would be false.

The budget is a straight line between centers with a numerical allowance of one billionth of a metre. The model omits path feasibility, moving time and obstacles. The test covers optimizer inputs only. Solar estimates, geometry, physical measurements, uncertainty assumptions and the interface require separate validation.


## Version-specific result

Node 24.16.0 passed all three checks against SHA-256 `a8d80e5523563a477315b122ed56b8c8cb69ea494f3fe7c99d18a8ac77c08bee`. The frozen winner test retained SHA-256 `0f1ac08c4ff80b8dc246551b98afca758813cca16da1755e65122a9037199fe4`.

```sh
node check-all.mjs path/to/src/plan.js
node check-boundaries.mjs path/to/src/plan.js
```

The supplementary list checker constructs an independent map of feasible ordered pairs, deletes each returned pair once and verifies that the map is empty. It checks every metric and requires strictly decreasing exact mixed-radix integer utilities. The first entry must equal the flexible result and the first diagonal entry must equal the fixed result. In 87,766 lists it checked 720,295 eligible entries, including 143 lists of all 144 possibilities. No duplicates, omissions or ordering errors were observed. A second synthetic trade-off showed a 60% to 65% gain in the worse session, paired with a fall in the mean from 80% to 65%.

The earlier revision `ba503cdfa874f901bcf75e573ef3dfa0cddfbb62a8d0af0f85a452026214c17f` passed the original choice tests and list tests. A later probe found that a displacement of (153,104) metres with budget 184.999999999 had a true length of 185 metres. The old result used 185.00000000000003 metres and dropped both off-diagonal choices. Scores (1,0) and (0,1) therefore yielded a lower score of 0 instead of 1. This is a synthetic numerical boundary outside the 100-metre grid. A sparse JavaScript score array also bypassed validation and returned a non-finite result.

The corrected revision passes 381 boundary checks covering all 127 positive integer right-triangle side combinations with hypotenuse at most 200, ignoring permutations. Each uses the full distance, the tolerance boundary and its immediately smaller representable budget. Expected distances derive directly from integer identities. The corrected code rejects a missing site, a sparse score and a NaN score with RangeError. Raw evidence is in the three `*-v2.json` files. Counts across different checks overlap in coverage and are reported separately.
