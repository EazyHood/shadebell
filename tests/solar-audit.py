"""Optional independent test. Run from the repository root with Node and pvlib installed.

    python tests/solar-audit.py src/sun.js
    python tests/solar-audit.py --reference-only  # no application code is loaded
"""

import argparse
import hashlib
import json
from pathlib import Path
import subprocess

import numpy as np
import pandas as pd
import pvlib
from pvlib.solarposition import spa_python

# Degrees north and east. Include both sides of the date line at the same latitude.
SITES = [
    (-89.9, 55), (-78, -170), (-66.56, 0), (-45, 170), (-33.87, 151.21),
    (-23.44, -46.63), (0, -180), (0, 180), (0, 0), (4.65, -74.05),
    (23.44, 90), (39.742476, -105.1786), (51.5, 0), (66.56, 25),
    (70, -150), (89.9, 15),
]
# Map coordinates reported by the observer. Do not infer them from his shadows.
# https://people.it.tamu.edu/~kevinkrisciunas/gnomon.html
SOUTH_BEND = (41 + 42.05 / 60, -(86 + 14.2 / 60))
COLLEGE_STATION = (30 + 37 / 60 + 14.8 / 3600, -(96 + 20 / 60 + 26.3 / 3600))
# Date, site, local UTC offset (hours), height (mm), fitted minimum (mm), radius (arcmin).
OBSERVATIONS = [
    ("2006-09-03", SOUTH_BEND, -4, 635, 431.3, 15.9),
    ("2006-11-12", COLLEGE_STATION, -6, 633, 704.99, 16.2),
    ("2007-09-24", COLLEGE_STATION, -5, 632, 379.8, 15.9),
]


def check_reference():
    # Reda & Andreas, NREL/TP-560-34302, Table A5.1. This example includes refraction.
    when = pd.to_datetime(["2003-10-17T19:30:30Z"])
    pos = spa_python(when, 39.742476, -105.1786, altitude=1830.14,
                     pressure=82000, temperature=11, delta_t=67).iloc[0]
    np.testing.assert_allclose([pos.apparent_zenith, pos.azimuth], [50.11162, 194.34024],
                               rtol=0, atol=1e-5)
    print(f"pvlib {pvlib.__version__} | NREL A5.1 | apparent zenith "
          f"{pos.apparent_zenith:.6f} deg | azimuth {pos.azimuth:.6f} deg")


def reference():
    days = ["2000-01-01", "2099-12-31"]
    for year in range(2000, 2100):
        days.extend(f"{year}-{date}" for date in ["03-20", "06-21", "09-22", "12-21"])
        if year % 4 == 0:
            days.append(f"{year}-02-29")
    # One minute midpoint each UTC hour, including night. Repeat at every site.
    grid = pd.to_datetime(sorted(days), utc=True).repeat(24)
    grid += pd.to_timedelta(np.tile(np.arange(24) * 3600 + 30, len(days)), unit="s")
    cases = [(grid, site) for site in SITES]
    for day, site, offset, *_ in OBSERVATIONS:
        start = pd.Timestamp(day, tz="UTC") - pd.Timedelta(hours=offset)
        cases.append((pd.date_range(start + pd.Timedelta(seconds=30), periods=1440, freq="min"), site))

    result = []
    for times, (lat, lon) in cases:
        # Topocentric, sea level, geometric center. No atmospheric correction.
        pos = spa_python(times, lat, lon, altitude=0, pressure=0, delta_t=None)
        result.append((times.as_unit("ms").asi8, lat, lon,
                       pos.azimuth.to_numpy(), pos.elevation.to_numpy()))
    return result


def subject(module, cases):
    program = """
    import { readFileSync } from 'node:fs';
    const { sunAt } = await import(process.argv[1]);
    const batches = JSON.parse(readFileSync(0, 'utf8'));
    const result = batches.map(([stamps, lat, lon]) => stamps.map(ms => {
        const {az, alt, east, north, up} = sunAt(ms, lat, lon);
        const values = [az, alt, east, north, up];
        if (!values.every(Number.isFinite) || az < 0 || az >= 360 || Math.abs(alt) > 90)
            throw Error(`Invalid solar output at ${ms}, ${lat}, ${lon}`);
        return values;
    }));
    process.stdout.write(JSON.stringify(result));
    """
    inputs = [[times.tolist(), lat, lon] for times, lat, lon, *_ in cases]
    out = subprocess.run(["node", "--input-type=module", "-e", program, module.resolve().as_uri()],
                         input=json.dumps(inputs), stdout=subprocess.PIPE, text=True, check=True)
    return [np.asarray(rows) for rows in json.loads(out.stdout)]


def enu(az, alt):
    az, alt = np.radians(az), np.radians(alt)
    return np.column_stack((np.sin(az) * np.cos(alt), np.cos(az) * np.cos(alt), np.sin(alt)))


def sweep(cases, outputs):
    az, alt = np.concatenate([case[3:] for case in cases], axis=1)
    actual = np.concatenate(outputs)
    a, b = actual[:, 2:], enu(az, alt)
    def norm(x):
        return np.linalg.norm(x, axis=1)

    np.testing.assert_allclose(norm(a), 1, rtol=0, atol=1e-10)
    np.testing.assert_allclose(a, enu(actual[:, 0], actual[:, 1]), rtol=0, atol=1e-8)
    angle = np.degrees(np.arctan2(norm(np.cross(a, b)), (a * b).sum(axis=1)))
    used = (alt >= 5) & (actual[:, 1] >= 5)
    cutoff = (alt >= 5) != (actual[:, 1] >= 5)
    tip = norm(a[used, :2] / a[used, 2:] - b[used, :2] / b[used, 2:]) * 1000
    print(f"Grid | {len(angle)} directions | {used.sum()} at or above 5 deg in both "
          f"| {cutoff.sum()} cutoff disagreements")
    if cutoff.any():
        k = int(cutoff.argmax())
        site, slot = divmod(k, len(cases[0][0]))
        stamps, lat, lon, *_ = cases[site]
        print(f"First cutoff disagreement | {pd.Timestamp(stamps[slot], unit='ms', tz='UTC')} "
              f"| lat {lat} | lon {lon} | model {actual[k, 1]:.6f} deg | SPA {alt[k]:.6f} deg")
    print(f"3D angular separation (deg) | median {np.median(angle):.6f} | "
          f"p95 {np.percentile(angle, 95):.6f} | max {angle.max():.6f}")
    print(f"Absolute elevation difference (deg) | max {abs(actual[:, 1] - alt).max():.6f}")
    i, j = divmod(int(angle.argmax()), len(cases[0][0]))
    stamps, lat, lon, *_ = cases[i]
    print(f"Largest angular difference | {pd.Timestamp(stamps[j], unit='ms', tz='UTC')} "
          f"| lat {lat} | lon {lon}")
    for label, mask in [("5+ deg", used), ("15+ deg", (alt >= 15) & (actual[:, 1] >= 15))]:
        values = tip[mask[used]]
        print(f"Tip displacement, {label} (mm per metre) | n {len(values)} | "
              f"p95 {np.percentile(values, 95):.3f} | max {values.max():.3f}")
    # A regression tolerance for this sample, never a field-accuracy guarantee.
    if angle.max() > 0.05:
        raise ValueError("Angular separation exceeded the 0.05 degree regression tolerance")


def observations(cases, outputs=None):
    heading = "Date | fitted minimum mm | SPA center mm"
    if outputs is not None:
        heading += " | model center mm | model minus fitted mm | upper limb diagnostic mm"
    print(heading)
    for i, (date, _, _, height, observed, radius) in enumerate(OBSERVATIONS):
        center = height / np.tan(np.radians(cases[i][4].max()))
        row = f"{date} | {observed:.2f} | {center:.3f}"
        if outputs is not None:
            angle = outputs[i][:, 1].max()
            model = height / np.tan(np.radians(angle))
            # A separate sensitivity check. The application does not use this correction.
            limb = height / np.tan(np.radians(angle + radius / 60))
            row += f" | {model:.3f} | {model - observed:+.3f} | {limb:.3f}"
        print(row)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("module", nargs="?", type=Path, default=Path("src/sun.js"))
    parser.add_argument("--reference-only", action="store_true")
    args = parser.parse_args()
    check_reference()
    cases = reference()
    n = len(SITES)
    if args.reference_only:
        print(f"Grid | {sum(len(c[0]) for c in cases[:n])} reference directions")
        observations(cases[n:])
        return
    print("sun.js SHA-256", hashlib.sha256(args.module.read_bytes()).hexdigest())
    outputs = subject(args.module, cases)
    sweep(cases[:n], outputs[:n])
    observations(cases[n:], outputs[n:])


if __name__ == "__main__":
    main()
