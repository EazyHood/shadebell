// Independent contract tests for Shadebell. No dependencies. Requires Node 24.
// Run from any directory with node check-pairs.mjs path/to/src/plan.js
// Run with --reference-only to exercise the reference and the hand-worked examples.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const argument = process.argv[2];
if (!argument) throw Error('Pass a local module filename or --reference-only');
const referenceOnly = argument === '--reference-only';
const moduleURL = referenceOnly ? null : pathToFileURL(argument);
const digest = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const version = moduleURL && digest(moduleURL);
const subject = moduleURL && (await import(moduleURL)).solvePairs;
if (!referenceOnly) assert.equal(typeof subject, 'function');

const q = x => Math.round(x * 1e9);
const site = (x, y, s, t) => ({ x, y, scores: [s, t] });
const primary = p => q(p.worst);
const average = p => q(p.mean);
const stay = p => Number(p.a === p.b);
const proximity = p => -q(p.dist);
const priority = [primary, average, stay, proximity, p => -p.a, p => -p.b];
const signature = p => priority.slice(0, 4).map(f => f(p));
const firstTwo = p => [p.a, p.b];

// Construct an exhaustive catalogue by taking each unordered edge once,
// then assigning its endpoints to both possible sessions. Keep all self-loops.
function catalogue(rows) {
  const all = [];
  function add(a, b, dist) {
    const early = rows[a].scores[0];
    const late = rows[b].scores[1];
    all.push({ a, b, worst: early < late ? early : late,
      mean: early / 2 + late / 2, dist });
  }
  for (let b = rows.length - 1; b >= 0; --b) {
    add(b, b, 0);
    for (let a = b - 1; a >= 0; --a) {
      const x = rows[a].x - rows[b].x, y = rows[a].y - rows[b].y;
      const distance = Math.sqrt(x * x + y * y);
      add(a, b, distance);
      add(b, a, distance);
    }
  }
  return all;
}

// Solve each criterion separately by eliminating all suboptimal survivors.
// The enumeration order deliberately opposes the final index tie-break.
function winner(choices, criteria = priority) {
  for (const criterion of criteria) {
    if (choices.length === 1) break;
    const target = Math.max(...choices.map(criterion));
    choices = choices.filter(c => criterion(c) === target);
  }
  assert.equal(choices.length, 1);
  return choices[0];
}
function reference(all, limit) {
  const allowed = all.filter(p => p.dist <= limit + 1e-9);
  return { fixed: winner(allowed.filter(p => p.a === p.b)), best: winner(allowed) };
}

const totals = { examples: 0, small: 0, square: 0, random: 0, reordered: 0, swapped: 0,
  largerLimit: 0, orderedPairsConsidered: 0, evaluations: 0, twelveSites: 0, moves: 0 };
let current;
function check(kind, label, rows, limit, all = catalogue(rows), manual = null) {
  current = { kind, label, rows, limit };
  assert.equal(all.length, rows.length ** 2);
  const expected = reference(all, limit);
  if (manual) {
    assert.deepEqual(firstTwo(expected.fixed), manual[0], 'Hand-worked fixed selection');
    assert.deepEqual(firstTwo(expected.best), manual[1], 'Hand-worked flexible selection');
  }
  const got = referenceOnly ? expected : subject(rows, limit);
  for (const mode of ['fixed', 'best']) {
    const result = got[mode], target = expected[mode];
    assert.deepEqual(firstTwo(result), firstTwo(target), mode + ' indices');
    for (const metric of ['worst', 'mean', 'dist']) {
      const observed = result[metric], correct = target[metric];
      assert.ok(Number.isFinite(observed) && observed >= 0, mode + ' invalid ' + metric);
      const tolerance = Number.EPSILON * 8 * Math.abs(correct);
      assert.ok(Math.abs(observed - correct) <= tolerance,
        mode + ' ' + metric + ' expected ' + correct + ', got ' + observed);
      assert.equal(q(observed), q(correct), mode + ' rank key for ' + metric);
    }
    assert.ok(result.dist <= limit + 1e-9, 'Reported move exceeds allowed distance');
  }
  assert.equal(got.fixed.a, got.fixed.b);
  assert.ok(primary(got.best) >= primary(got.fixed));
  totals[kind]++;
  totals.evaluations++;
  totals.orderedPairsConsidered += all.length;
  if (rows.length === 12) totals.twelveSites++;
  if (got.best.a !== got.best.b) totals.moves++;
  return got;
}
function protect(rows) {
  for (const row of rows) {
    Object.freeze(row.scores);
    Object.freeze(row);
  }
  return Object.freeze(rows);
}
function example(name, rows, limit, fixed, best = [fixed, fixed]) {
  return check('examples', name, protect(rows), limit, catalogue(rows), [[fixed, fixed], best]);
}

function runExamples() {
  example('single unrounded', [site(1, 1, 1 / 3, 1 / 7)], 0, 0);
  example('all unshaded', [site(7, 8, 0, 0), site(1, 2, 0, 0)], 200, 0);
  example('all shaded', Array.from({ length: 12 }, (_, i) => site(i, i, 1, 1)), 200, 0);
  const diagonal = [site(0, 0, 1, 0), site(3, 4, 0, 1)];
  example('diagonal at limit', diagonal, 5, 0, [0, 1]);
  example('accepted near boundary', diagonal, 5 - 0.99e-9, 0, [0, 1]);
  example('excluded before rounding', diagonal, 5 - 1.01e-9, 0);
  example('reverse edge', [...diagonal].reverse(), 5, 0, [1, 0]);
  example('diagonal sublimit', diagonal, 4, 0);
  example('duplicate centers', [site(0, 0, 1, 0), site(0, 0, 0, 1)], 0, 0, [0, 1]);
  example('same index beats coincident move', [site(0, 0, 1, 0), site(0, 0, 0, 1),
    site(5, 0, 1, 1)], 0, 2);
  example('exactly one nanometre', [site(0, 0, 1, 0), site(1e-9, 0, 0, 1)], 0, 0, [0, 1]);
  example('beyond one nanometre', [site(0, 0, 1, 0), site(1.0001e-9, 0, 0, 1)], 0, 0);
  example('maximum allowed distance', [site(0, 0, 1, 0), site(120, 160, 0, 1)], 200, 0, [0, 1]);
  example('beyond maximum', [site(0, 0, 1, 0), site(120, 161, 0, 1)], 200, 0);
  example('mean breaks worst tie before move preference', [site(0, 0, .5, .8),
    site(1, 0, .1, .9)], 1, 0, [0, 1]);
  example('shortest move', [site(0, 0, 1, 0), site(2, 0, 0, 1),
    site(1, 0, 0, 1)], 3, 0, [0, 2]);
  example('index a precedes index b', [site(0, 0, 1, 0), site(10, 0, 0, 1),
    site(9, 0, 1, 0), site(1, 0, 0, 1)], 1, 0, [0, 3]);
  example('rounded distance tie', [site(0, 0, 1, 0), site(1 + .49e-9, 0, 0, 1),
    site(1 - .49e-9, 0, 0, 1)], 2, 0, [0, 1]);
  example('different distance bins', [site(0, 0, 1, 0), site(1 + .51e-9, 0, 0, 1),
    site(1 + .49e-9, 0, 0, 1)], 2, 0, [0, 2]);
  example('worst tie then mean', [site(0, 0, .6 + .49e-9, .7),
    site(2, 0, .6 - .49e-9, 1)], 0, 1);
  example('different worst bins', [site(0, 0, .6 + .51e-9, .7),
    site(2, 0, .6 + .49e-9, 1)], 0, 0);
  example('half-up rounding near zero', [site(0, 0, 0, 1), site(2, 0, .5e-9, .1)], 0, 1);
  example('round mean independently', [site(0, 0, .6, .8),
    site(3, 0, .6 + .1e-9, .8 + .51e-9)], 0, 0);
  example('mean over a rounding boundary', [site(0, 0, .6, .8 + .98e-9),
    site(3, 0, .6, .8 + 1.02e-9)], 0, 1);
  example('no hidden threshold', [site(0, 0, .00001, 0), site(3, 0, 0, .00001)],
    3, 0, [0, 1]);
  example('late winner outside a short list', Array.from({ length: 12 },
    (_, i) => site(i, 0, i === 11 ? 1 : .2, i === 10 ? 1 : .2)), 1, 10, [11, 10]);

  const fair = [site(0, 0, .64, .64), site(10, 0, 1, .1), site(12, 0, .2, .4)];
  const protectedChoice = example('mean-only trap', fair, 2, 0).best;
  const meanOnly = winner(catalogue(fair).filter(p => p.dist <= 2),
    [average, primary, stay, proximity, ...priority.slice(-2)]);
  assert.deepEqual(firstTwo(meanOnly), [1, 2]);
  assert.ok(meanOnly.mean > protectedChoice.mean && meanOnly.worst < protectedChoice.worst);
  const raw = example('quantized worst can fall by less than one billionth',
    [site(0, 0, .6 + .49e-9, .7), site(3, 0, .1, 1),
      site(2, 0, .6 - .49e-9, .1)], 1, 0, [2, 1]);
  assert.ok(raw.best.worst < raw.fixed.worst && primary(raw.best) === primary(raw.fixed));
  return { meanOnly, protectedChoice, rawPrecisionExample: raw };
}

function runSmall() {
  const grid = [[0, 0], [3, 0], [3, 4], [0, 4]];
  function repeat(n, square) {
    const options = square ? 9 : 27;
    for (let code = 0; code < options ** n; ++code) {
      let value = code;
      const rows = protect(Array.from({length: n}, (_, i) => {
        const choice = value % options;
        value = Math.floor(value / options);
        const center = grid[square ? i : Math.floor(choice / 9)];
        return site(...center, (choice % 3) / 2, Math.floor(choice / 3) % 3 / 2);
      }));
      const all = catalogue(rows);
      for (const limit of [0, 3, 4, 5]) {
        check(square ? 'square' : 'small', n + '-' + code, rows, limit, all);
      }
    }
  }
  for (const n of [1, 2, 3]) repeat(n, false);
  repeat(4, true);
}

const seed = 0x5be11234;
let state = seed;
function next() {
  state = (Math.imul(1664525, state) + 1013904223) >>> 0;
  return state / 2 ** 32;
}
const integer = n => Math.floor(next() * n);
function runRandom() {
  for (let run = 0; run < 8192; run++) {
    const n = run < 4096 ? 1 + run % 12 : 12;
    const rows = [];
    const score = () => {
      switch (run % 4) {
        case 0: return integer(4) / 3;
        case 1: return .5 + (integer(601) - 300) * 1e-11;
        case 2: return next();
        default: return integer(5) / 4;
      }
    };
    while (rows.length < n) {
      const duplicate = rows.length && integer(6) === 0 ? rows[integer(rows.length)] : null;
      const coordinate = () => run % 2 ? (integer(801) - 400) / 4 : integer(5);
      rows.push(site(duplicate?.x ?? coordinate(), duplicate?.y ?? coordinate(), score(), score()));
    }
    protect(rows);
    const limit = [0, 200, 1, 2.5, 5, integer(2000) / 10, next() * 200][run % 7];
    const all = catalogue(rows);
    const base = check('random', run, rows, limit, all);
    const shuffled = rows.slice();
    for (let i = n - 1; i > 0; i--) {
      const j = integer(i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const reordered = check('reordered', run, protect(shuffled), limit);
    const swapped = check('swapped', run, protect(rows.map(r =>
      site(r.x, r.y, r.scores[1], r.scores[0]))), limit);
    const relaxed = check('largerLimit', run, rows, limit + (200 - limit) / 2, all);
    for (const mode of ['fixed', 'best']) {
      assert.deepEqual(signature(base[mode]), signature(reordered[mode]));
      assert.deepEqual(signature(base[mode]), signature(swapped[mode]));
    }
    assert.deepEqual(firstTwo(relaxed.fixed), firstTwo(base.fixed));
    assert.ok(primary(relaxed.best) >= primary(base.best));
    if (primary(relaxed.best) === primary(base.best)) {
      assert.ok(average(relaxed.best) >= average(base.best));
    }
  }
}

try {
  const observations = runExamples();
  runSmall();
  runRandom();
  if (moduleURL) assert.equal(digest(moduleURL), version, 'Module changed during execution');
  console.log(JSON.stringify({
    status: referenceOnly ? 'REFERENCE ONLY' : 'PASS',
    node: process.version, targetSha256: version, testSha256: digest(new URL(import.meta.url)),
    seed, totals, observations,
    scope: 'Synthetic two-session schedule choices. No field, solar, geometry or interface validation.'
  }, null, 2));
} catch (error) {
  console.error(JSON.stringify({status: 'FAIL', version, totals, current}, null, 2));
  throw error;
}
