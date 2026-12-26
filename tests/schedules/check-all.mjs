// Validate the entire sorted result list separately from the winner checks.
// Run with Node 24 and a local module, e.g. node check-all.mjs path/to/src/plan.js
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const digest = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const target = pathToFileURL(process.argv[2]);
const version = digest(target);
const { solvePairs } = await import(target);
const q = v => BigInt(Math.round(v * 1e9));
const id = p => 12 * p.a + p.b;
const seed = 0x51f802dc;
let state = seed;
const uniform = () => {
  state ^= state << 13;
  state ^= state >>> 17;
  state ^= state << 5;
  return (state >>> 0) * 2 ** -32;
};
const rand = n => Math.floor(n * uniform());

// Pack the six criteria as one exact mixed-radix integer. Each lower
// criterion's range is strictly smaller than one step of its parent.
function utility(p) {
  let value = q(p.worst) * 1000000001n + q(p.mean);
  value = value * 2n + BigInt(p.a === p.b);
  value = value * 200000000002n + (200000000001n - q(p.dist));
  return value * 144n + BigInt(143 - id(p));
}
const counts = { hand: 0, exhaustive: 0, seeded: 0, lists: 0,
  expectedEntries: 0, fullListsOf144: 0, diagonalOnly: 0 };
let current;
function check(kind, rows, limit, manualCount) {
  current = {kind, rows, limit};
  const expected = new Map();
  for (let i = 0; i < rows.length ** 2; i++) {
    const a = i % rows.length, b = Math.floor(i / rows.length);
    const left = rows[a], right = rows[b];
    const dist = Math.sqrt((left.x - right.x) ** 2 + (left.y - right.y) ** 2);
    if (dist > limit + 1e-9) continue;
    const x = left.scores[0], y = right.scores[1];
    const pair = {a, b, dist, mean: x / 2 + y / 2, worst: Math.min(x, y)};
    expected.set(id(pair), pair);
  }
  const size = expected.size;
  if (manualCount !== undefined) assert.equal(size, manualCount);
  const {fixed, best, all} = solvePairs(rows, limit);
  assert.ok(Array.isArray(all));
  assert.equal(all.length, size, 'Missing or extra pairs');
  let previous, firstFixed;
  for (const p of all) {
    for (const k of [p.a, p.b]) {
      assert.ok(Number.isInteger(k) && k >= 0 && k < rows.length, 'Invalid site index');
    }
    const truth = expected.get(id(p));
    assert.ok(truth, 'Ineligible or duplicate pair ' + id(p));
    expected.delete(id(p));
    for (const k of ['mean', 'worst', 'dist']) {
      assert.ok(Number.isFinite(p[k]) && p[k] >= 0, 'Invalid ' + k);
      assert.ok(Math.abs(p[k] - truth[k]) <= 8 * Number.EPSILON * truth[k],
        'Incorrect ' + k + ' for pair ' + id(p));
      assert.equal(q(p[k]), q(truth[k]), 'Incorrect ranking bin');
    }
    const value = utility(truth);
    if (previous !== undefined) assert.ok(previous > value, 'Wrong list order at pair ' + id(p));
    previous = value;
    if (p.a === p.b) firstFixed ??= p;
  }
  assert.equal(expected.size, 0);
  assert.deepEqual(best, all[0], 'Flexible choice must be the first entry');
  assert.deepEqual(fixed, firstFixed, 'Stationary choice must be the highest ranked diagonal');
  counts.lists++;
  counts[kind]++;
  counts.expectedEntries += size;
  if (size === 144) counts.fullListsOf144++;
  if (size === rows.length) counts.diagonalOnly++;
  return {fixed, best};
}
const site = (x,y,s,t) => ({x, y, scores: [s,t]});
try {
  const coincident = Array.from({length:12}, () => site(0,0,.5,.5));
  check('hand', coincident, 0, 144);
  const far = Array.from({length:12}, (_,i) => site(i*15, 0, 0, 0));
  check('hand', far, 0, 12);
  check('hand', far, 15, 34);
  check('hand', far, 200, 144);
  const edge = [site(0,0,.5,.3), site(3,4,.9,.2)];
  check('hand', edge, 5 - 1.01e-9, 2);
  check('hand', edge, 5 - 1e-9, 4);
  check('hand', [site(0,0,1,0), site(200 + 1e-9,0,0,1)], 200, 4);
  check('hand', [site(0,0,1,0), site(200 + 1.01e-9,0,0,1)], 200, 2);
  check('hand', [site(0,0,.9,.1), site(1 + .49e-9,0,.1,.9),
    site(1 - .49e-9,0,.1,.9), site(1 - .51e-9,0,.1,.9)], 2, 16);
  const tradeoff = check('hand', [site(0,0,1,.6), site(10,0,.65,0), site(12,0,0,.65)], 2, 5);
  assert.ok(tradeoff.fixed.worst < tradeoff.best.worst && tradeoff.fixed.mean > tradeoff.best.mean);
  const scores = [.5 - .49e-9, .5 + .49e-9, .5 + .51e-9];
  const coords = [[0,0], [3,0], [0,4]];
  for (let n = 1; n <= 3; n++) {
    for (let code = 0; code < 27 ** n; code++) {
      const rows = Array.from({length:n}, (_,i) => {
        const c = Math.floor(code / 27 ** i) % 27;
        return site(...coords[c % 3], scores[Math.floor(c/3)%3], scores[Math.floor(c/9)]);
      });
      for (const l of [0,3,4,5]) check('exhaustive', rows, l);
    }
  }
  for (let r = 0; r < 6000; r++) {
    const n = r % 12 + 1;
    const coord = () => rand(4) ? rand(201) / 2 : 0;
    const score = () => rand(2) ? uniform() : rand(4) / 3;
    const rows = Array.from({length:n}, () => site(coord(), coord(), score(), score()));
    check('seeded', rows, [0,1,50,200,200*uniform()][r % 5]);
  }
  assert.equal(version, digest(target));
  console.log(JSON.stringify({status:'PASS', node:process.version, targetSha256:version,
    testSha256:digest(new URL(import.meta.url)), seed, counts, tradeoff}, null, 2));
} catch (error) {
  console.error(JSON.stringify({status:'FAIL', version, counts, current}, null, 2));
  throw error;
}
