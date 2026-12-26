// Project each solid onto the receiving plane. A rectangle swept along a
// segment is the convex hull of its four corners at the two ends.
export function corners({ x, y, w, d }) {
  return [[x, y], [x + w, y], [x + w, y + d], [x, y + d]]
}
function cross(a,b,c) {
  return (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0])
}
function chain(list) {
  const part = []
  for (const p of list) {
    while (part.length > 1 && cross(part[part.length-2],part[part.length-1],p) <= 0) part.pop()
    part.push(p)
  }
  part.pop()
  return part
}

export function footprint(block, height, ray) {
  const rise = block.h - height
  if (rise <= 0) return []
  const base = corners(block)
  const points = base.concat(base.map(([x,y])=>[x+ray.x*rise,y+ray.y*rise]))
  points.sort((a,b)=>a[0]-b[0] || a[1]-b[1])
  return chain(points).concat(chain(points.reverse()))
}

// Intersect one convex ring with a closed, axis-aligned half-plane.
function cut(ring, axis, side, sign) {
  const out = []
  let prev = ring[ring.length-1]
  let prevIn = (prev[axis]-side)*sign >= 0
  for (const v of ring) {
    const inside = (v[axis]-side)*sign >= 0
    if (inside !== prevIn) {
      const ratio = (side-prev[axis])/(v[axis]-prev[axis])
      const other = prev[1-axis] + ratio * (v[1-axis]-prev[1-axis])
      out.push(axis ? [other,side] : [side,other])
    }
    if (inside) out.push(v)
    prev = v
    prevIn = inside
  }
  return out
}

export function crop(ring, rect) {
  const { x, y, w, d } = rect
  for (const [axis, side, sign] of [[0,x,1],[1,y,1],[0,x+w,-1],[1,y+d,-1]]) {
    if (ring.length < 3) return []
    ring = cut(ring, axis, side, sign)
  }
  return ring.length >= 3 ? ring : []
}

function area(ring) {
  let twice = 0
  for (let k = 2; k < ring.length; k++) twice += cross(ring[0],ring[k-1],ring[k])
  return Math.abs(twice)*.5
}

// All clipped sun projections are convex. Between consecutive vertex and
// crossing x-coordinates, vertical boundary order is constant. Union length
// is affine there, so one midpoint per slab integrates it without a grid.
export function unionArea(rings) {
  if (!rings.length) return 0
  if (rings.length === 1) return area(rings[0])
  const cuts = [], edges = []
  for (let k = 0; k < rings.length; k++) {
    const ring = rings[k]
    let last = ring[ring.length-1]
    for (const next of ring) {
      cuts.push(next[0])
      let a = last, b = next
      last = next
      if (b[0] < a[0]) [a,b] = [b,a]
      if (b[0] === a[0]) continue
      const m = (b[1]-a[1])/(b[0]-a[0])
      // Anchor each line at its own endpoint. This avoids subtracting
      // enormous y-intercepts for nearly vertical edges.
      for (const e of edges) {
        if (k === e.id || e.m === m) continue
        const lo = Math.max(e.x,a[0]), hi = Math.min(e.end,b[0])
        if (lo >= hi) continue
        const gap = (e.y + (lo-e.x)*e.m) - (a[1] + (lo-a[0])*m)
        const x = lo + gap/(m-e.m)
        if (x > lo && x < hi) cuts.push(x)
      }
      edges.push({ id:k, x:a[0], y:a[1], end:b[0], m })
    }
  }
  cuts.sort((a,b)=>a-b)
  let total = 0
  const low = new Float64Array(rings.length)
  const high = new Float64Array(rings.length)
  for (let i = 1; i < cuts.length; i++) {
    const width = cuts[i]-cuts[i-1]
    if (width <= 1e-12) continue
    const x = cuts[i-1] + width * .5
    low.fill(Infinity)
    high.fill(-Infinity)
    for (const edge of edges) {
      if (x <= edge.x || x >= edge.end) continue
      const y = edge.y + edge.m * (x-edge.x)
      low[edge.id] = Math.min(low[edge.id],y)
      high[edge.id] = Math.max(high[edge.id],y)
    }
    const order = []
    for (let j = 0; j < rings.length; j++) if (high[j] > low[j]) order.push(j)
    order.sort((a,b)=>low[a]-low[b])
    let end = -Infinity, span = 0
    for (const j of order) {
      if (high[j] <= end) continue
      span += high[j] - Math.max(end, low[j])
      end = high[j]
    }
    total += width * span
  }
  return total
}

export function projections(blocks, height, ray) {
  const polys = []
  for (const b of blocks) {
    if (b.h <= height) continue
    const dx = (b.h-height)*ray.x, dy = (b.h-height)*ray.y
    polys.push({ ring:footprint(b,height,ray),
      x0:b.x+Math.min(0,dx), y0:b.y+Math.min(0,dy),
      x1:b.x+b.w+Math.max(0,dx), y1:b.y+b.d+Math.max(0,dy) })
  }
  return polys
}

export function tabletop(table, polys) {
  const rings = []
  const whole = table.w * table.d
  for (const p of polys) {
    if (p.x1 <= table.x || p.y1 <= table.y ||
        p.x0 >= table.x+table.w || p.y0 >= table.y+table.d) continue
    const ring = crop(p.ring,table)
    if (ring.length < 3) continue
    const a = area(ring)
    if (a >= whole*(1-1e-13)) return 1
    if (a > 0) rings.push(ring)
  }
  const raw = unionArea(rings)/whole
  return raw < 1e-13 ? 0 : raw > 1-1e-13 ? 1 : raw
}

export function covered(table, blocks, ray) {
  return tabletop(table,projections(blocks,table.h,ray))
}
