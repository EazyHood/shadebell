# Shadebell

**[Open the planner](https://eazyhood.github.io/shadebell/) · [Español](https://eazyhood.github.io/shadebell/?lang=es) · [Take it offline](https://github.com/EazyHood/shadebell/releases/download/v1.0.0/shadebell-field-kit.zip) · [Guía en español](guide/es.md)**

The mural looks like a great place for a reading table at 9 am. Leave the books there and the afternoon group gets no shade. Shadebell helps a school librarian pick a fixed spot or one move between two breaks, then take the decision outside and check it.

[![Shadebell displays the Santa Marta example and the recommended move from the mural to the café.](guide/courtyard.jpg)](https://eazyhood.github.io/shadebell/)

The layouts are fictional. The date, coordinates and dimensions drive the calculations. All figures below are predictions of direct shade on a tabletop.

## Try it at the next bell

1. Open the planner. Tap **A** on the courtyard to leave the table by the mural. Compare the two break averages, **75.7%** and **0%**.
2. Tap **Best fixed spot**. At the atrium B the lower average is **37.3%**. Tap **Up to one move**. An 11.5 m move from A to C lifts it to **75.7%**. Shadebell compares the less shaded break first so a great morning cannot hide an afternoon in full sun.
3. Open **Table** and choose **Least shade**. At 09:59 only **39.9%** of the surface at A is shaded. Drag the clock or use the arrow keys. The clock samples each minute at 30 seconds.
4. Open **Compare 9 plans**. Set the maximum move to 11.49 m. A to B wins. Change it to 11.5 m and A to C returns. Try zero, then use **Cancel** to keep the original plan.
5. Open **Field sheet**. As an exercise, mark point 1 of the first break as shade with one tap and point 4 as sun with two taps. Both are plausible separately. No single wall height in range can explain them together. Change 4 to shade and check again.

## Use your own sketch

Choose **Yards → Start an empty yard** or **Edit yard**. Measure in metres from the upper left, X right and Y down. Enter the date, latitude, east-positive longitude, local UTC offset on that date and bearing of grid up clockwise from true north. Make sure both breaks share that offset and leave a gap between them. Place solid rectangular blocks by their upper left corners and approved table locations by their centers. Drag them or type their coordinates. Set the table dimensions, height margin and carry limit.

**Compare breaks** evaluates each permitted pair. Scores use the shortest heights within the margin. Compare the entered and taller heights in the ranking. A warning appears if the winner changes at the entered heights. The route checks a straight carry of the full rectangle, without turning. Allow space for people and check access and time on site. A tie on the lower average can favor moving if the two-break mean improves.

**Field sheet** shows where to set the table and when to check each of five points. The maps and spot predictions on the sheet use the entered heights. Leave uncertain observations blank. A match at a few points cannot establish a full break's average. A browser without WebGL 2 can still calculate, use the overhead plan and export files.

## Save before you leave

The app holds the active yard in memory. It has no login, tracking SDK, map service or remote calculation. The site host receives ordinary page requests. Download the kit, extract it and open `shadebell.html` to work entirely offline. The same document lives in [docs/index.html](docs/index.html). Use a modern browser with JavaScript enabled.

| Choose | You get |
|---|---|
| Files → Save plan | An editable JSON file with layout, selected spots and field notes. Reopen it with **Open a saved plan**. Use generic labels and check the coordinates before sharing. |
| Files → Export every minute | A CSV of both breaks, with one column per location and height scenario. The gap is omitted. |
| Field sheet → Offline sheet | A script-free HTML sheet you can read or print later. Save the JSON as well if you need to change marks. |

## Other cases to try

Use the kit or [examples](examples) with **Files → Open a saved plan**.

| File | Expected behavior |
|---|---|
| `courtyard.json` | Santa Marta with blank marks. Use [the English](examples/field-en.html) or [Spanish](examples/field-es.html) sheet and [120 minute samples](examples/minutes.csv). |
| `practice-marks.json` | The hypothetical point 1 and 4 conflict described above. |
| `wall.json` | Block 5 removes four ordered moves. B and B to C tie on the lower average. |
| `height-margin.json` | Moving B 30 cm closer to the building changes which pair wins at the entered heights. |
| `night.json` | Shadebell declines to rank plans when any break sample falls below 5° solar elevation. |
| `library.json` | The two breaks in Toronto have different lengths and share the same best spot. |

Try **Yards → Toronto** for a south-facing plan where the best spot stays the same for both groups.

## Check the work

[Method, worked numbers and limits](guide/method.md) · [Solar checks and published stick measurements](guide/solar-check.md) · [Area tests](tests/geometry/README.md) · [Pair selection tests](tests/schedules/review.md)

A flat yard and grid-aligned solid prisms simplify a real site. The score excludes clouds, trees, sloped surfaces, reflections, heat and UV. Verify conditions and permissions on site. No school trial or health outcome is claimed.

The repository includes the compiled app. To rebuild with Node.js 24 and npm, run the following from the root.

```sh
npm ci --ignore-scripts
npm run verify
npm start
```

Open the loopback address that the server prints. The default port is 7262. The verification runs the app tests, the [field audit](tests/field-audit.mjs), the build, content and size checks, and a byte comparison of the example files. If you intentionally change the application, run `npm run build` and `npm run examples` before verifying the new outputs.

The field audit enumerates all 59,049 partial sun/shade/blank records in each of ten synthetic settings. It compares the observation solver with a separate set of coverage masks built using projected polygons. Both use the same solar direction. A second check compares 50,000 straight carries against a separating-axis test. The additional Python and Node checks linked above are optional and report their own assumptions.

## Made for GenHacks

One entrant, **EazyHood**. OpenAI Codex agents assisted extensively with research, design, implementation, tests, documentation and the presentation. The application uses deterministic geometry and astronomy. The courtyard, desk, book artwork, interface icons and layouts were built for Shadebell. There is no model download.

Three.js renders the interactive scene. DM Sans and Fraunces come from Fontsource. esbuild bundles the document. Node.js, Python, NumPy, pandas, pvlib, Shapely and GEOS supported the checks. The accompanying film uses edited Edge screen captures, Blender Cycles renders of the app geometry, custom graphics, @napi-rs/canvas, FontTools, OpenCV, SciPy and FFmpeg. OpenAI Sound generated the original instrumental score. See [the method](guide/method.md) for source references and [third-party licenses](licenses) for the distributed dependencies.

[MIT license](LICENSE) for the original code. The bundled libraries and fonts retain their licenses.
