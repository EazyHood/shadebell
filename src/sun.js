// Mean equinox coordinates. Equations and assumptions are cited in guide/method.md.
const rad = Math.PI / 180
const { sin, cos, atan2, hypot } = Math
const dayMs = 86_400_000
const epoch = Date.UTC(2000, 0, 1, 12)
const turn = angle => ((angle % 360) + 360) % 360

/** Geometric center of the Sun. East-positive longitude. Angles in degrees. */
export function sunAt(ms, lat, lon) {
  if (![ms, lat, lon].every(Number.isFinite) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    throw new RangeError('coordinates')
  }
  // US Naval Observatory, Approximate Solar Coordinates. UTC approximates UT1.
  const days = (ms - epoch) / dayMs
  const anomaly = turn(357.529 + 0.98560028 * days) * rad
  const longitude = (280.459 + 0.98564736 * days +
    1.915 * sin(anomaly) + 0.020 * sin(2 * anomaly)) * rad
  const tilt = (23.439 - 0.00000036 * days) * rad
  const ra = atan2(cos(tilt) * sin(longitude), cos(longitude))
  const dec = Math.asin(sin(tilt) * sin(longitude))
  // Greenwich mean sidereal time, compact expression with centuries correction.
  const gmst = 15 * (18.697375 + 24.065709824279 * days + .0000258 * (days / 36525) ** 2)
  const hour = turn(gmst + lon) * rad - ra
  const phi = lat * rad
  const equator = cos(dec) * cos(hour)
  const east = -cos(dec) * sin(hour)
  const north = cos(phi) * sin(dec) - sin(phi) * equator
  const up = sin(phi) * sin(dec) + cos(phi) * equator
  const az = turn(atan2(east, north) / rad)
  const alt = atan2(up, hypot(east, north)) / rad
  return { az, alt, east, north, up }
}

export const minElevation = 5

/** Grid up bears heading° east of true north, +x right, +y down. */
export function shadowRay(sun, heading = 0) {
  if (sun.alt < minElevation || sun.up <= 0) return null
  const a = heading * rad
  return {
    x: (sin(a) * sun.north - cos(a) * sun.east) / sun.up,
    y: (cos(a) * sun.north + sin(a) * sun.east) / sun.up
  }
}

export function midnight(date, offset) {
  const t = Date.parse(date + 'T00:00:00Z')
  if (!Number.isFinite(t) || new Date(t).toISOString().slice(0,10) !== date ||
      !Number.isInteger(offset) || offset < -720 || offset > 840) throw new RangeError('date')
  return t - offset * 60000
}

export function sampleSun(site, minute) {
  const time = midnight(site.date, site.offset) + (minute + .5) * 60_000
  const sun = sunAt(time, site.lat, site.lon)
  return { ...sun, ray: shadowRay(sun, site.heading), time, minute }
}
