"""Reproduce Shadebell covered() checks with Python 3, Shapely 2 and Node 24."""
import argparse
import hashlib
import json
import math
import platform
import random
import subprocess
from collections import Counter
from pathlib import Path

import shapely
from shapely import MultiPoint, box, union_all

SEED = 20261226
EPS = 1e-9  # Absolute error in the fraction of the full tabletop.
BASE_SCENES = 1024


def rect(x, y, w, d, h):
    return dict(x=x, y=y, w=w, d=d, h=h)


def scene(table, blocks, dx=1, dy=0):
    return dict(table=table, blocks=blocks, ray=dict(x=dx, y=dy))


def reference(table, blocks, ray):
    # Work in a local frame. A convex prism projects to the convex hull
    # of its projected corners. GEOS performs the union and area overlay.
    q = box(0, 0, table['w'], table['d'])
    hulls = []
    for b in blocks:
        rise = b['h'] - table['h']
        if rise <= 0:
            continue
        left, top = b['x'] - table['x'], b['y'] - table['y']
        corners = [(x + t * ray['x'], y + t * ray['y'])
                   for x in (left, left + b['w'])
                   for y in (top, top + b['d'])
                   for t in (0, rise)]
        hulls.append(MultiPoint(corners).convex_hull)
    return q.intersection(union_all(hulls)).area / q.area


def controls():
    t = rect(8, 8, 2, 2, 1)
    def west(h):
        return rect(7, 8, 1, 2, h)
    def band(y, d, h=3):
        return rect(7, y, 1, d, h)

    yield 'empty', scene(t, []), 0
    yield 'below plane', scene(t, [west(0.5)]), 0
    yield 'level with plane', scene(t, [west(1)]), 0
    yield 'vertical sun', scene(t, [west(15)], 0, 0), 0
    yield 'facing away', scene(t, [west(5)], -1, 0), 0
    yield 'ends on table edge', scene(t, [rect(6, 8, 1, 2, 2)]), 0
    yield 'grazes side', scene(t, [rect(7, 7, 1, 1, 4)]), 0
    yield 'grazes corner', scene(t, [rect(6, 6, 1, 1, 2)], 1, 1), 0
    yield 'fractional height', scene(t, [west(1.25)]), 1/8
    yield 'half table', scene(t, [west(2)]), 1/2
    yield 'whole table', scene(t, [west(3)]), 1
    yield 'swept sides only', scene(t, [rect(4, 8, 1, 2, 7)]), 1
    yield 'diagonal triangle', scene(t, [west(3)], 1, 1), 1/2
    # The diagonal band |x-y| <= 1 misses two right triangles of area 1/2.
    yield 'diagonal band', scene(t, [rect(7, 7, 1, 1, 3)], 1, 1), 3/4
    yield 'thin strip', scene(t, [west(1.0000004)]), 2e-7
    yield 'thin opening', scene(t, [band(8, 1), band(9.0001, .9999)]), .99995
    yield 'adjacent halves', scene(t, [band(8, 1), band(9, 1)]), 1
    yield 'split shadow', scene(t, [band(8, .5), band(9.5, .5)]), 1/2
    a, b = band(8, 1.5, 2), rect(5, 8.5, 1, 1.5, 4.5)
    yield 'overlapping shadows', scene(t, [a, b]), (1.5 + 2.25 - 1) / 4
    yield 'nested shadows', scene(t, [a, rect(5, 8, 1, 1, 3.5)]), 3/8
    yield 'three layers', scene(t, [west(2), rect(5, 8, 1, 2, 4),
                                     rect(3, 8, 1, 2, 6)]), 1/2
    yield 'zenith offset', scene(t, [west(11)], .00001, 0), .00005
    yield 'low sun', scene(t, [west(1.125)], 1/math.tan(math.radians(5)), 0), (
        .125 / (2*math.tan(math.radians(5))))


def transform(s, f, ray=None):
    return dict(table=f(s['table']), blocks=[f(b) for b in s['blocks']],
                ray=s['ray'] if ray is None else ray)


def turn(s):
    def quarter(r):
        return rect(100 - r['y'] - r['d'], r['x'], r['d'], r['w'], r['h'])
    return transform(s, quarter, dict(x=-s['ray']['y'], y=s['ray']['x']))


def disjoint(a, b):
    return (a['x'] + a['w'] <= b['x'] or b['x'] + b['w'] <= a['x'] or
            a['y'] + a['d'] <= b['y'] or b['y'] + b['d'] <= a['y'])


def random_scene(rng, i):
    """Aim solids upstream and offline. Exclude overlapping footprints."""
    u = rng.uniform
    t = rect(u(42, 58), u(42, 58), u(.4, 3.5), u(.4, 3.5), u(.5, 1.3))
    angle = u(-math.pi, math.pi)
    if i % 5 == 0:
        angle = (i % 4) * math.pi / 2 + rng.choice([0, 1e-11, -1e-8, 1e-6])
    if i % 5 == 1:
        angle = (2*(i % 4) + 1) * math.pi / 4
    dx, dy = math.cos(angle), math.sin(angle)
    length = 1 / math.tan(math.radians(rng.choice([5, 45, u(5, 89.999), u(10, 80)])))
    n = 1 + i % 10
    blocks = []
    for _ in range(150):
        w, d = u(.12, 3.4), u(.12, 3.4)
        r = u(.1, 15)
        side = rng.choice([0, u(-1.8, 1.8), u(-4, 4)])
        x = t['x'] + u(0, t['w']) - dx*r - dy*side
        y = t['y'] + u(0, t['d']) - dy*r + dx*side
        h = rng.choice([t['h'], u(.2, 15), u(2, 12),
                        min(25, t['h'] + r/length * u(.9, 1.5))])
        b = rect(x - w/2, y - d/2, w, d, h)
        if disjoint(t, b) and all(disjoint(a, b) for a in blocks):
            blocks.append(b)
            if len(blocks) == n:
                break
    assert len(blocks) == n
    return scene(t, blocks, length * dx, length * dy)


def cases():
    for label, s, value in controls():
        for j in range(4):
            yield 'analytic', f'{label} {j*90}deg', s, value, None
            s = turn(s)

    # Deliberately cross the first-contact and full-cover boundaries.
    t = rect(8, 8, 2, 2, 1)
    for start in (2, 4):
        for exponent in range(1, 14):
            for sign in (-1, 1):
                h = start + sign * 10**(-exponent)
                s = scene(t, [rect(6, 8, 1, 2, h)])
                yield 'contact', f'height {h}', s, min(1, max(0, (h-2)/2)), None

    # A near-axial sun can make an edge enter or leave the table gradually.
    for slope in (0, 1e-14, 1e-11, 1e-9, 1e-8, 1e-7, 1e-6, .0001, .01, .1):
        for sign in (-1, 1):
            s = scene(t, [rect(7, 8, 1, 2, 3)], 1, sign*slope)
            for j in range(4):
                yield 'grazing', f'gradient {sign*slope} {j*90}deg', s, 1-slope/2, None
                s = turn(s)

    rng = random.Random(SEED)
    for i in range(BASE_SCENES):
        s = random_scene(rng, i)
        name = f'scene {i}'
        yield 'random', name, s, None, None
        yield 'turn', name+' rotated', turn(s), None, name
        moved = transform(s, lambda r: dict(r, x=r['x']+71.25, y=r['y']+13.5))
        yield 'translation', name+' moved', moved, None, name
        lifted = transform(s, lambda r: dict(r, h=r['h']+1.25))
        yield 'elevation', name+' lifted', lifted, None, name
        if len(s['blocks']) > 1:
            rev = dict(s, blocks=s['blocks'][::-1])
            yield 'order', name+' reversed', rev, None, name
        for offset in (-.15, .15):
            changed = dict(s, blocks=[dict(b, h=b['h']+offset) for b in s['blocks']])
            yield 'height', name+f' {offset:+g}m', changed, None, (name, offset)


NODE = """
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const { covered } = await import(pathToFileURL(process.argv[1]).href);
const scenes = JSON.parse(readFileSync(0, 'utf8'));
const answers = scenes.map(({table, blocks, ray}) => {
  try {
    const value = covered(table, blocks, ray);
    return Number.isFinite(value) ? value : 'non-finite or nonnumeric result';
  } catch (error) {
    return 'threw ' + error.name;
  }
});
console.log(JSON.stringify({node: process.version, answers}));
"""


def sha(data):
    return hashlib.sha256(data).hexdigest()


def run():
    parser = argparse.ArgumentParser()
    parser.add_argument('module', nargs='?', type=Path)
    parser.add_argument('--save', type=Path)
    args = parser.parse_args()
    rows = list(cases())
    fixtures = [s for _, _, s, _, _ in rows]
    serialized = json.dumps(fixtures, separators=(',', ':'), allow_nan=False).encode()
    targets = []
    base = {}
    max_check = 0
    for group, label, s, expected, relation in rows:
        assert all(disjoint(b, s['table']) for b in s['blocks']), label
        computed = reference(**s)
        assert -1e-12 <= computed <= 1+1e-12, label
        if group == 'random':
            base[label] = computed
        if isinstance(relation, str):
            expected = base[relation]
        if isinstance(relation, tuple):
            origin, change = relation
            assert (computed-base[origin])*math.copysign(1, change) >= -1e-12, label
        if expected is not None:
            max_check = max(max_check, abs(computed-expected))
            assert abs(computed-expected) < 1e-12, (label, computed, expected)
        targets.append(computed if expected is None else expected)
    report = dict(python=platform.python_version(), shapely=shapely.__version__,
                  geos=shapely.geos_version_string, seed=SEED,
                  cases=len(rows), groups=Counter(r[0] for r in rows),
                  fixture_sha256=sha(serialized), script_sha256=sha(Path(__file__).read_bytes()),
                  max_reference_self_check=max_check,
                  partial_cases=sum(EPS < x < 1-EPS for x in targets),
                  absolute_tolerance=EPS)
    if args.module:
        digest = sha(args.module.read_bytes())
        proc = subprocess.run(['node', '--input-type=module', '--eval', NODE, str(args.module)],
                              input=serialized, capture_output=True, check=True, timeout=90)
        assert digest == sha(args.module.read_bytes()), 'Module changed during evaluation'
        returned = json.loads(proc.stdout)
        answers = returned['answers']
        failures, errors, observed = [], {}, {}
        for row, want, got in zip(rows, targets, answers, strict=True):
            group, label, s, _, relation = row
            observed[label] = got
            valid = type(got) in (float, int) and 0 <= got <= 1
            err = abs(got-want) if valid else None
            if valid and (group not in errors or err > errors[group]['absolute_error']):
                errors[group] = dict(label=label, absolute_error=err, expected=want, observed=got)
            reason = None
            if not valid:
                reason = 'invalid output'
            elif err > EPS:
                reason = 'area mismatch'
            elif relation:
                origin = relation if isinstance(relation, str) else relation[0]
                prev = observed[origin]
                if type(prev) in (float, int):
                    if isinstance(relation, str) and abs(prev-got) > EPS:
                        reason = 'invariance lost'
                    if isinstance(relation, tuple) and (got-prev)*math.copysign(1, relation[1]) < -EPS:
                        reason = 'monotonicity lost'
            if reason:
                failures.append(dict(label=label, reason=reason, expected=want, observed=got, input=s))
        report.update(node=returned['node'], module=args.module.name, module_sha256=digest,
                      worst_by_group=errors, max_absolute_error=max(
                          (e['absolute_error'] for e in errors.values()), default=None),
                      failure_count=len(failures), first_failures=failures[:5])
    result = json.dumps(report, indent=2, allow_nan=False)
    print(result)
    if args.save:
        args.save.write_text(result + '\n', encoding='utf-8')
    return 1 if report.get('failure_count') else 0


if __name__ == '__main__':
    raise SystemExit(run())
