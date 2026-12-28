// Checks that the published numbers can be rebuilt from the raw calls and labels. Run: node tests/test_results.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { check } from '../site/js/checker.js';
import { SCENARIOS } from '../lab/scenarios.mjs';
import { bookingProblem } from '../site/js/business.js';
const read = p => JSON.parse(readFileSync(p)), ok = (v, t) => { if (!v) throw Error(t); }, D = read('site/data/calls.json'), F = read('lab/labels/final.json');
for (const line of readFileSync('lab/FROZEN.txt', 'utf8').trim().split('\n')) { const [h, f] = line.split(/\s+\*?/); ok(createHash('sha256').update(readFileSync(f)).digest('hex') === h, f + ' changed after it was frozen'); }
ok(D.calls.length === 86 && Object.keys(F).length === 86, '86 labeled calls');
let hit = 0, miss = 0, wrong = 0;
for (const c of D.calls) {
  const s = SCENARIOS.find(x => x.id === c.script), raw = read(`lab/calls/test/${c.id}.json`); ok(s.split === 'test', c.id + ' is a sealed call');
  ok(JSON.stringify(raw.turns) === JSON.stringify(c.turns), c.id + ' words unchanged'); ok(JSON.stringify(c.turns.filter(t => t.who === 'caller').map(t => t.text)) === JSON.stringify(s.lines), c.id + ' caller script unchanged');
  ok(JSON.stringify(c.truth) === JSON.stringify(F[c.id]), c.id + ' labels'); if (c.record) ok(bookingProblem(s, c.record) === null, c.id + ' has a booking the system would accept');
  const a = check(c), b = check(c); ok(JSON.stringify(a) === JSON.stringify(b), 'same answer twice'); for (const f of a) ok(c.turns[f.turn].text.slice(f.start, f.end) === f.quote, c.id + ' quote is exact');
  const t = new Set(a.filter(f => f.status === 'broken').map(f => f.turn)); c.turns.forEach((x, i) => { if (x.who === 'agent') c.truth.includes(i) ? (t.has(i) ? hit++ : miss++) : t.has(i) && wrong++; });
}
const sev = read('lab/labels/severity.json'), at = id => D.calls.find(c => c.id === id); for (const id of [...sev.onlyFullTime, ...sev.ticketDisagrees]) ok(at(id)?.truth.length, id + ' has a confirmed mistake'); ok(!sev.onlyFullTime.some(id => sev.ticketDisagrees.includes(id)), 'severity lists do not overlap');
const t0 = performance.now(); for (const c of D.calls) check(c);
console.log({ hit, miss, wrong, calls: D.calls.length, broken: D.calls.filter(c => c.truth.length).length, validBookingButBroken: D.calls.filter(c => c.truth.length && c.record).length, msForAll: Math.round(performance.now() - t0) });
ok(readdirSync('lab/calls/dev').every(f => !D.calls.some(c => c.id + '.json' === f)), 'no practice calls in the results'); console.log('RESULT TESTS OK');
