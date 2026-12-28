// Joins both tests (calls, marks, AI-judge answers) into the one file the website reads.   Usage: node lab/export.mjs
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { AGENTS } from './run_calls.mjs';
import { check as v1 } from './round2/checker_v1.js';

const read = p => JSON.parse(readFileSync(p)), calls = [], cut = (s, n) => String(s ?? '').slice(0, n);
for (const [R, test] of [['lab/round2', 1], ['lab/round3', 2]]) {
  const labels = read(R + '/labels/final.json'), A = read(R + '/labels/a.json');
  for (const f of readdirSync(R + '/calls').sort()) {
    const { model, ...c } = read(R + '/calls/' + f), j = existsSync(R + '/judge/' + f) ? read(R + '/judge/' + f) : null, truth = labels[c.id];
    calls.push({ ...c, test, truth, why: Object.fromEntries(truth.map(t => [t, A[c.id].find(x => x.line === t)?.why ?? ''])),
      judge: j && j.broken.filter(b => c.turns[+b.reply]?.who === 'agent').map(b => ({ reply: +b.reply, quote: cut(b.quote, 240), why: cut(b.why, 200) })),
      ...(test === 1 ? { v1: [...new Set(v1(c).filter(x => x.status === 'broken').map(x => x.turn))] } : {}) });
  }
}
const agents = Object.fromEntries(Object.entries(AGENTS).filter(([k]) => calls.some(c => c.agent === k)).map(([k, a]) => [k, { name: a.name, maker: a.maker }]));
writeFileSync('site/data/calls.json', JSON.stringify({ meta: read('lab/notes.json'), agents, calls }));
console.log(calls.length, 'calls exported');
