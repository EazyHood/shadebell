// Every possible assignment fits on a field sheet. Examine all ordered pairs.
function key({a, b, worst, mean, dist}) {
  return [Math.round(worst * 1e9), Math.round(mean * 1e9),
    a === b ? 1 : 0, -Math.round(dist * 1e9), -a, -b]
}

export function compare(a, b) {
  const u = key(a), v = key(b)
  for (let i = 0; i < u.length; i++) {
    if (u[i] !== v[i]) return v[i] - u[i]
  }
  return 0
}

export function pair(rows, a, b) {
  const p = rows[a], q = rows[b]
  const first = p.scores[0], second = q.scores[1]
  return { a, b, worst: Math.min(first, second), mean: (first + second) / 2,
    dist: Math.sqrt((p.x - q.x) ** 2 + (p.y - q.y) ** 2) }
}

export function solvePairs(rows, limit) {
  if (!Array.isArray(rows) || rows.length < 1 || rows.length > 12 ||
      !Number.isFinite(limit) || limit < 0 || limit > 200 ||
      !Array.from(rows).every(r => r && Number.isFinite(r.x) && Number.isFinite(r.y) &&
        Array.isArray(r.scores) && r.scores.length === 2 &&
        Array.from(r.scores).every(f => Number.isFinite(f) && f >= 0 && f <= 1))) {
    throw new RangeError('Invalid placement options')
  }
  const all = []
  for (let a = 0; a < rows.length; a++) {
    for (let b = 0; b < rows.length; b++) {
      const option = pair(rows, a, b)
      if (option.dist <= limit + 1e-9) all.push(option)
    }
  }
  all.sort(compare)
  return { best: all[0], fixed: all.find(p => p.a === p.b), all }
}
