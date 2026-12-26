"""Extra cross-check by rational integration along the direction of light."""
from fractions import Fraction as F
import json
from pathlib import Path
import subprocess
import sys

from geometry import EPS, NODE, cases, sha


def exact(table, blocks, ray):
    # Reflect coordinate axes so both shadow components are nonnegative.
    # On a line v = y - m*x the horizontal section is an interval. A ray
    # sweeps that interval by extending its exit along +x, up to the roof.
    dx, dy = F(ray['x']), F(ray['y'])
    if dx == dy == 0:
        return F(0)
    swap = abs(dy) > abs(dx)
    if swap:
        dx, dy = dy, dx
    m = abs(dy / dx)

    def sides(r, extension):
        x, y, w, d = (F(r[k]) for k in 'xywd')
        if swap:
            x, y, w, d = y, x, d, w
        if dx < 0:
            x = -x-w
        if dy < 0:
            y = -y-d
        return x, x+w, y, y+d, extension

    target = sides(table, F(0))
    objects = [sides(b, (F(b['h'])-F(table['h']))*abs(dx))
               for b in blocks if b['h'] > table['h']]
    # The possible endpoints are constants X or (Y-v)/m. Their ordering
    # changes only at v = Y - m*X. Include both original and shifted exits.
    X, Y = set(), set()
    for left, right, bottom, top, reach in [target, *objects]:
        X.update((left, right, right+reach))
        Y.update((bottom, top, top+m*reach))
    v0, v1 = target[2]-m*target[1], target[3]-m*target[0]
    knots = sorted({v for x in X for y in Y if v0 <= (v := y-m*x) <= v1})

    def interval(r, v):
        x0, x1, y0, y1, reach = r
        if m:
            x0 = max(x0, (y0-v)/m)
            x1 = min(x1, (y1-v)/m)
        elif not y0 <= v <= y1:
            return None
        if x0 < x1:
            return x0, x1 + reach
        return None

    area = F(0)
    for a, b in zip(knots, knots[1:]):
        v = (a+b)/2
        entrance, exit_ = interval(target, v)
        # Disjoint footprints imply a source must lie entirely upstream
        # or downstream of this table section. Upstream shade is a prefix.
        end = entrance
        for obj in objects:
            hit = interval(obj, v)
            if hit and hit[0] <= entrance:
                end = max(end, min(exit_, hit[1]))
        area += (b-a) * (end-entrance)
    return area / (F(table['w']) * F(table['d']))


def main(module, comparison):
    reference = json.loads(Path(comparison).read_text(encoding='utf-8'))
    digest = sha(Path(module).read_bytes())
    assert reference['module_sha256'] == digest
    worst = {r['label'] for r in reference['worst_by_group'].values()}
    chosen = [(label, s) for group, label, s, _, _ in cases()
              if label in worst or group in ('analytic', 'contact', 'grazing')
              or (group == 'random' and int(label.split()[1]) % 64 == 0)]
    inputs = json.dumps([s for _, s in chosen], separators=(',', ':')).encode()
    result = subprocess.run(['node', '--input-type=module', '--eval', NODE, module],
                            capture_output=True, input=inputs, check=True, timeout=60)
    assert sha(Path(module).read_bytes()) == digest
    got = json.loads(result.stdout)['answers']
    details = []
    for (name, s), value in zip(chosen, got, strict=True):
        rational = exact(**s)
        assert 0 <= value <= 1
        error = abs(rational - F(value))
        details.append(dict(label=name, expected=float(rational), observed=value,
                            absolute_error=float(error)))
    report = dict(module_sha256=digest, script_sha256=sha(Path(__file__).read_bytes()),
                  fixtures_sha256=sha(inputs), cases=len(chosen), absolute_tolerance=EPS,
                  worst=max(details, key=lambda row: row['absolute_error']),
                  failures=sum(row['absolute_error'] > EPS for row in details))
    print(json.dumps(report, indent=2))
    return bool(report['failures'])


if __name__ == '__main__':
    sys.exit(main(*sys.argv[1:]))
