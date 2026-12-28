// Checks that the published numbers can be rebuilt from the raw calls and marks. Run: node tests/test_results.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { check as v2 } from '../site/js/checker.js';
import { check as v1 } from '../lab/round2/checker_v1.js';
import { bookingProblem } from '../site/js/business.js';
const read = p => JSON.parse(readFileSync(p)), ok = (v, t) => { if (!v) throw Error(t); }, same = (a, b, t) => ok(JSON.stringify(a) === JSON.stringify(b), t), hash = s => createHash('sha256').update(s).digest('hex');
const D = read('site/data/calls.json'), frozen = f => Object.fromEntries(readFileSync(f, 'utf8').trim().split('\n').map(l => l.split(/\s+\*?/).reverse()));
for (const [f, h] of Object.entries(frozen('lab/FROZEN.txt'))) ok(hash(readFileSync(f)) === h, f + ' changed after it was locked');
ok(hash(readFileSync('lab/round2/checker_v1.js', 'utf8').replace('../../site/js/business.js', './business.js')) === frozen('lab/round2/FROZEN.txt')['site/js/checker.js'], 'version 1 is the locked one');
for (const [test, R, scripts, check] of [[1, 'lab/round2', 'lab/round2/scripts.json', v1], [2, 'lab/round3', 'lab/scripts3.json', v2]]) {
  const calls = D.calls.filter(c => c.test === test), F = read(R + '/labels/final.json'), A = read(R + '/labels/a.json'), B = read(R + '/labels/b.json'), S = read(scripts), n = { hit: 0, miss: 0, wrong: 0 };
  same(calls.map(c => c.id + '.json').sort(), readdirSync(R + '/calls').sort(), 'every finished call is published'); same(Object.keys(F).sort(), calls.map(c => c.id).sort(), 'every call is graded');
  for (const c of calls) {
    const s = S.find(x => x.id === c.script), raw = read(`${R}/calls/${c.id}.json`);
    for (const k of ['turns', 'log', 'record']) same(raw[k], c[k], `${c.id} ${k} unchanged`); same(c.turns.filter(t => t.who === 'caller').map(t => t.text), s.lines, c.id + ' caller script unchanged');
    same(c.truth, F[c.id], c.id + ' marks'); const la = A[c.id].map(x => x.line), lb = B[c.id].map(x => x.line); c.turns.forEach((t, i) => { if (t.who === 'agent' && la.includes(i) === lb.includes(i)) ok(c.truth.includes(i) === la.includes(i), `${c.id} line ${i}: both graders agreed`); });
    if (c.judge) { const j = read(`${R}/judge/${c.id}.json`); ok(j.model.includes('nemotron-3.5-super-vl-120b'), 'one judge'); same(c.judge.map(x => x.reply), j.broken.filter(b => c.turns[+b.reply]?.who === 'agent').map(b => +b.reply), c.id + ' judge answers'); }
    if (c.record) { ok(bookingProblem(s, c.record) === null, c.id + ' booking the system would accept'); if (c.truth.length) ok(c.expect.booked && ['trade', 'day', 'window', 'fee'].every(k => c.expect[k] == null || c.expect[k] === c.record[k]), c.id + ' is counted as a correct booking'); }
    const found = check(c); same(found, check(c), 'same answer twice'); for (const f of found) ok(c.turns[f.turn].text.slice(f.start, f.end) === f.quote, c.id + ' quote is exact');
    const t = new Set(found.filter(f => f.status === 'broken').map(f => f.turn)); if (test === 1) same([...t], c.v1, c.id + ' version 1 flags');
    c.turns.forEach((x, i) => { if (x.who === 'agent') { const odd = test === 2 && D.meta.wrongReason[c.id]?.includes(i); if (odd) ok(t.has(i) && c.truth.includes(i), 'wrong-reason list'); c.truth.includes(i) ? (t.has(i) && !odd ? n.hit++ : n.miss++) : t.has(i) && n.wrong++; if (odd) n.wrong++; } });
  }
  console.log('test', test, { calls: calls.length, bad: calls.filter(c => c.truth.length).length, ...n });
}
for (const id of D.meta.unsaved) { const c = D.calls.find(c => c.id === id), i = c.truth.find(t => /not(?:e|ed|es)\b/i.test(c.turns[t].text)); ok(i !== undefined, id + ' claims a note'); ok(D.meta.savedLater.includes(id) === c.log.some(l => l.note && l.after > i), id + ' saved later or never'); }
console.log('RESULT TESTS OK');
