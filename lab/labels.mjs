// Compares the two blind labelers, writes their disagreements for a tiebreaker, then joins everything.
// Usage: node lab/labels.mjs compare   |   node lab/labels.mjs join
import { readFileSync, writeFileSync } from 'node:fs';
const R = process.env.ROUND ?? 'lab/round3';

const read = p => JSON.parse(readFileSync(p)), A = read(R + '/labels/a.json'), B = read(R + '/labels/b.json');
const packet = readFileSync(R + '/packet.txt', 'utf8'), blocks = Object.fromEntries(packet.split('=== CALL ').slice(1).map(b => [b.split('\n')[0].trim(), b]));
const agentLines = id => [...blocks[id].matchAll(/^(\d+) AGENT:/gm)].map(m => +m[1]);
let both = 0, onlyA = 0, onlyB = 0, neither = 0;
const agreed = {}, open = [];
for (const id of Object.keys(blocks)) {
  const a = new Map(A[id].map(x => [x.line, x.why])), b = new Map(B[id].map(x => [x.line, x.why])); agreed[id] = [];
  for (const l of agentLines(id)) {
    if (a.has(l) && b.has(l)) { both++; agreed[id].push(l); } else if (a.has(l)) { onlyA++; open.push({ id, line: l, reason: a.get(l) }); } else if (b.has(l)) { onlyB++; open.push({ id, line: l, reason: b.get(l) }); } else neither++;
  }
}
const n = both + onlyA + onlyB + neither, po = (both + neither) / n, pe = ((both + onlyA) * (both + onlyB) + (neither + onlyB) * (neither + onlyA)) / n ** 2, kappa = (po - pe) / (1 - pe);
if (process.argv[2] === 'compare') {
  const ids = [...new Set(open.map(o => o.id))];
  writeFileSync(R + '/labels/dispute.txt', packet.split('=== CALL ')[0] + ids.map(id => `=== CALL ${blocks[id]}DECIDE: ${open.filter(o => o.id === id).map(o => `line ${o.line} (one labeler marked it: ${o.reason})`).join('; ')}\n`).join('\n'));
  console.log({ replies: n, both, onlyA, onlyB, agree: (po * 100).toFixed(1) + '%', kappa: kappa.toFixed(2), disputes: open.length });
} else {
  const C = read(R + '/labels/c.json'); let upheld = 0;
  for (const o of open) { const v = C.find(x => x.id === o.id && +x.line === o.line); if (!v) throw Error(`no ruling for ${o.id} line ${o.line}`); if (v.broken) { agreed[o.id].push(o.line); upheld++; } }
  for (const id in agreed) agreed[id].sort((x, y) => x - y);
  writeFileSync(R + '/labels/final.json', JSON.stringify(agreed, null, 1));
  console.log({ replies: n, broken: Object.values(agreed).flat().length, disputes: open.length, upheld, agree: (po * 100).toFixed(1) + '%', kappa: kappa.toFixed(2) });
}
