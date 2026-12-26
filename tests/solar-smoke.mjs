// From the repository root, run node tests/solar-smoke.mjs
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'

const {sunAt, sampleSun, shadowRay} = await import(pathToFileURL(process.argv[2] ?? 'src/sun.js'))
const rad = Math.PI / 180

// One sample per site from solar-audit.py using pvlib 0.16.2, pressure=0, delta_t=None.
// Columns are UTC, latitude, longitude, azimuth and geometric elevation (degrees).
const cases = [
  ['2000-01-01T00:00:30Z', -89.9, 55, 125.67136100, 23.01058142],
  ['2028-02-29T20:00:30Z', -78, -170, 54.86348405, 14.61413447],
  ['2043-09-22T17:00:30Z', -66.56, 0, 282.06275211, 4.99715849],
  ['2099-12-31T00:00:30Z', -45, 170, 24.93935833, 66.45023452],
  ['2026-06-21T04:00:30Z', -33.87, 151.21, 328.50541372, 25.59287265],
  ['2026-12-21T15:00:30Z', -23.44, -46.63, 90.03938510, 89.04875504],
  ['2024-03-20T00:00:30Z', 0, -180, 91.67609287, 88.25987328],
  ['2024-03-20T00:00:30Z', 0, 180, 91.67609287, 88.25987328],
  ['2000-03-20T12:00:30Z', 0, 0, 87.57469550, 88.27899187],
  ['2026-06-21T14:00:30Z', 4.65, -74.05, 61.85677109, 43.29600724],
  ['2086-09-22T00:00:30Z', 23.44, 90, 90.58231446, 1.85022299],
  ['2000-12-21T19:00:30Z', 39.742476, -105.1786, 180.35602646, 26.81653143],
  ['2026-09-22T15:00:30Z', 51.5, 0, 233.91686851, 25.27012376],
  ['2026-09-22T05:00:30Z', 66.56, 25, 100.83809683, 4.99420855],
  ['2026-12-21T09:00:30Z', 70, -150, 341.95307271, -42.66790238],
  ['2026-06-21T19:00:30Z', 89.9, 15, 299.69227033, 23.38556913],
]

let peak = 0
for (const [date, lat, lon, az, alt] of cases) {
  const p = sunAt(Date.parse(date), lat, lon)
  assert.ok(p.az >= 0 && p.az < 360 && Math.abs(p.alt) <= 90)
  assert.ok(Math.abs(Math.hypot(p.east, p.north, p.up) - 1) < 1e-10)
  const chord = Math.hypot(
    p.east - Math.sin(az * rad) * Math.cos(alt * rad),
    p.north - Math.cos(az * rad) * Math.cos(alt * rad),
    p.up - Math.sin(alt * rad)
  )
  const angle = 2 * Math.asin(chord / 2) / rad
  assert.ok(angle < 0.05, `${date} (${lat}, ${lon}) deviates by ${angle} degrees`)
  peak = Math.max(peak, angle)
  for (const heading of [0, 23, 90, 180, 270]) {
    const ray = shadowRay(p, heading)
    if (p.alt < 5) {
      assert.equal(ray, null)
    } else {
      const length = 1 / Math.tan(p.alt * rad)
      const bearing = (p.az + 180 - heading) * rad
      assert.ok(Math.hypot(ray.x - length * Math.sin(bearing),
                           ray.y + length * Math.cos(bearing)) < 1e-10)
    }
  }
}
console.log(`${cases.length} SPA samples, maximum angular separation ${peak.toFixed(6)} degrees`)

// Fitted minima from https://people.it.tamu.edu/~kevinkrisciunas/gnomon.html
// The observed dark edge differs from the modeled solar center. Report both.
const bend = [41 + 42.05 / 60, -86 - 14.2 / 60]
const college = [30 + 37 / 60 + 14.8 / 3600, -96 - 20 / 60 - 26.3 / 3600]
for (const [date, location, offset, height, observed, spa] of [
  ['2006-09-03', bend, -240, 635, 431.3, 433.064672],
  ['2006-11-12', college, -360, 633, 704.99, 713.524473],
  ['2007-09-24', college, -300, 632, 379.8, 381.971094]
]) {
  const [lat, lon] = location
  const site = {date, lat, lon, offset, heading: 0}
  let min = Infinity
  for (let minute = 0; minute < 1440; minute++) {
    const {ray, time} = sampleSun(site, minute)
    assert.equal(time, Date.parse(date + 'T00:00:30Z') + 60000 * (minute - offset))
    if (ray) min = Math.min(min, Math.hypot(ray.x, ray.y) * height)
  }
  assert.ok(Math.abs(min - spa) < 1, `${date} minimum differs from SPA by at least 1 mm`)
  console.log(`${date} fitted ${observed.toFixed(2)} mm, model ${min.toFixed(3)} mm, difference ${(min - observed).toFixed(3)} mm`)
}
