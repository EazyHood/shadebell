// Boundary probes added after the first candidate passed the original tests.
// Run with node check-boundaries.mjs path/to/src/plan.js
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const digest = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const target = pathToFileURL(process.argv[2]);
const version = digest(target);
const {solvePairs} = await import(target);
const predecessor = n => {
  const number = new Float64Array([n]);
  const bits = new BigUint64Array(number.buffer);
  bits[0]--;
  return number[0];
};
const failures = [];
let evaluations = 0, triples = 0;

// The lengths are known integers without consulting any square-root routine.
for (let d = 1; d <= 200; d++) {
  for (let x = 1; x < d; x++) {
    for (let y = 1; y <= x; y++) {
      if (x*x + y*y !== d*d) continue;
      triples++;
      const rows = [{x:0, y:0, scores:[1,0]}, {x, y, scores:[0,1]}];
      for (const limit of [d, d-1e-9, predecessor(d-1e-9)]) {
        const threshold = limit + 1e-9;
        const allowed = d <= threshold;
        const expectedCount = allowed ? 4 : 2;
        const expectedWorst = Number(allowed);
        const result = solvePairs(rows, limit);
        evaluations++;
        if (result.best.worst !== expectedWorst || result.all.length !== expectedCount) {
          failures.push({x,y,d,limit,threshold,expectedCount,actualCount:result.all.length,
            expectedWorst,actualWorst:result.best.worst});
        }
      }
    }
  }
}

// Additional invalid JS inputs. Sparse arrays cannot result from parsed JSON.
// These findings do not affect the status for valid schedule inputs.
function malformed(rows) {
  try {
    const plan = solvePairs(rows, 0);
    return Number.isFinite(plan.best.worst) ? 'accepted' : 'non-finite result';
  } catch (e) {
    return e.name;
  }
}
const robustness = {
  missingSite: malformed(Array(1)),
  missingScore: malformed([{x:0,y:0,scores:[,1]}]),
  nanScore: malformed([{x:0,y:0,scores:[1,NaN]}])
};
assert.equal(digest(target), version);
console.log(JSON.stringify({status: failures.length ? 'DISCREPANCY' : 'PASS',
  node:process.version, targetSha256:version, testSha256:digest(new URL(import.meta.url)),
  triples, evaluations, failures, robustness}, null, 2));
if (failures.length) process.exitCode = 1;
