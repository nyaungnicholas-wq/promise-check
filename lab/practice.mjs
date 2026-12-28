// Scores the current checker on round 1, which is now practice material.   node lab/practice.mjs [all]
import { readdirSync, readFileSync } from 'node:fs'; import { check } from '../site/js/checker.js';
const F = JSON.parse(readFileSync('lab/round1/labels/final.json')), dir = 'lab/round1/calls/test/'; let h = 0, m = 0, w = 0;
for (const f of readdirSync(dir)) { const c = JSON.parse(readFileSync(dir + f)), T = F[c.id]; if (!T) continue; const r = check(c).filter(x => x.status === 'broken'), t = new Set(r.map(x => x.turn));
  c.turns.forEach((x, i) => { if (x.who !== 'agent') return; const bad = T.includes(i); if (bad && t.has(i)) h++; else if (bad) { m++; console.log('MISS ', c.id, i, x.text.slice(0, 200)); } else if (t.has(i)) { w++; console.log('FALSE', c.id, i, r.filter(y => y.turn === i).map(y => y.kind + ':' + y.claim + ' (' + y.why + ')').join(' + '), '|', x.text.slice(0, 160)); } }); }
console.log('round 1 as practice: caught', h, 'missed', m, 'false alarms', w);
