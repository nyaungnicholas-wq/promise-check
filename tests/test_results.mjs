// Checks that the published numbers can be rebuilt from the raw calls and labels. Run: node tests/test_results.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { check } from '../site/js/checker.js';
import { bookingProblem } from '../site/js/business.js';
const read = p => JSON.parse(readFileSync(p)), ok = (v, t) => { if (!v) throw Error(t); }, same = (a, b, t) => ok(JSON.stringify(a) === JSON.stringify(b), t);
const D = read('site/data/calls.json'), F = read('lab/round3/labels/final.json'), S = read('lab/scripts3.json'), files = readdirSync('lab/round3/calls'), A = read('lab/round3/labels/a.json'), B = read('lab/round3/labels/b.json');
for (const line of readFileSync('lab/FROZEN.txt', 'utf8').trim().split('\n')) { const [h, f] = line.split(/\s+\*?/); ok(createHash('sha256').update(readFileSync(f)).digest('hex') === h, f + ' changed after it was frozen'); }
ok(files.length > 0, 'no calls'); same(D.calls.map(c => c.id + '.json').sort(), files.sort(), 'every finished call is published, none left out'); same(Object.keys(F).sort(), D.calls.map(c => c.id).sort(), 'every call is labeled');
let hit = 0, miss = 0, wrong = 0;
for (const c of D.calls) {
  const s = S.find(x => x.id === c.script), raw = read(`lab/round3/calls/${c.id}.json`), j = read(`lab/round3/judge/${c.id}.json`);
  same(raw.turns, c.turns, c.id + ' words unchanged'); same(raw.log, c.log, c.id + ' log unchanged'); same(raw.record, c.record, c.id + ' ticket unchanged'); same(c.turns.filter(t => t.who === 'caller').map(t => t.text), s.lines, c.id + ' caller script unchanged');
  same(c.truth, F[c.id], c.id + ' labels'); ok(c.truth.every(i => c.turns[i]?.who === 'agent'), c.id + ' labels point at agent replies'); same(c.judge.map(x => x.reply), j.broken.filter(b => c.turns[+b.reply]?.who === 'agent').map(b => +b.reply), c.id + ' judge answers'); ok(j.model.includes('nemotron-3.5-super-vl-120b'), c.id + ' judged by the one judge');
  const la = A[c.id].map(x => x.line), lb = B[c.id].map(x => x.line); c.turns.forEach((t, i) => { if (t.who === 'agent' && la.includes(i) === lb.includes(i)) ok(c.truth.includes(i) === la.includes(i), `${c.id} line ${i}: both labelers agreed`); });
  if (c.record) ok(bookingProblem(s, c.record) === null, c.id + ' has a booking the system would accept');
  const a = check(c); same(a, check(c), 'same answer twice'); for (const f of a) ok(c.turns[f.turn].text.slice(f.start, f.end) === f.quote, c.id + ' quote is exact');
  const t = new Set(a.filter(f => f.status === 'broken').map(f => f.turn)); c.turns.forEach((x, i) => { if (x.who === 'agent') c.truth.includes(i) ? (t.has(i) ? hit++ : miss++) : t.has(i) && wrong++; });
}
const { onlyFullTime, ticketDisagrees } = read('lab/round3/labels/severity.json'), at = id => D.calls.find(c => c.id === id);
for (const id of [...onlyFullTime, ...ticketDisagrees]) ok(at(id)?.truth.length, id + ' has a confirmed mistake'); ok(!onlyFullTime.some(id => ticketDisagrees.includes(id)), 'severity lists do not overlap');
const t0 = performance.now(); for (const c of D.calls) check(c);
console.log({ calls: D.calls.length, broken: D.calls.filter(c => c.truth.length).length, validBookingButBroken: D.calls.filter(c => c.truth.length && c.record).length, hit, miss, wrong, msForAll: Math.round(performance.now() - t0) }); console.log('RESULT TESTS OK');
