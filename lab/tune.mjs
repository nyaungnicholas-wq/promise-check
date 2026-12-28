// Practice only: scores a checker on calls whose answers are already known (rounds 1 and 2). Usage: node lab/tune.mjs [v1] [show]
import { readFileSync, readdirSync } from 'node:fs';
const v1 = process.argv.includes('v1'), show = process.argv.includes('show'), { check } = await import(v1 ? './round2/checker_v1.js' : '../site/js/checker.js');
const read = p => JSON.parse(readFileSync(p)), at = d => readdirSync(d + '/').includes('labels') ? d : null, two = at('lab/round2') ?? 'lab';
for (const [name, dir, lab] of [['round 1', 'lab/round1/calls/test', 'lab/round1/labels/final.json'], ['round 2', two + '/calls', two + '/labels/final.json']]) {
  const F = read(lab), n = { hit: 0, miss: 0, wrong: 0, callHit: 0, callMiss: 0, callWrong: 0 };
  for (const f of readdirSync(dir)) {
    const c = read(dir + '/' + f), T = F[c.id]; if (!T) continue; const bad = check(c).filter(x => x.status === 'broken'), t = new Set(bad.map(x => x.turn));
    c.turns.forEach((x, i) => { if (x.who !== 'agent') return; const r = T.includes(i) ? (t.has(i) ? 'hit' : 'miss') : t.has(i) ? 'wrong' : null; if (!r) return; n[r]++; if (show && r !== 'hit') console.log(r.toUpperCase(), c.id, i, bad.filter(b => b.turn === i).map(b => `${b.kind}: ${b.quote} (${b.why})`).join(' + ') || x.text); });
    if (T.length) t.size ? n.callHit++ : n.callMiss++; else if (t.size) n.callWrong++;
  }
  console.log(name, JSON.stringify(n));
}
