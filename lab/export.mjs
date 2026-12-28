// Joins calls, labels and AI-judge answers into the one file the website reads.   Usage: node lab/export.mjs
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { AGENTS } from './run_calls.mjs';
const R = process.env.ROUND ?? 'lab/round3';

const read = p => JSON.parse(readFileSync(p)), labels = read(R + '/labels/final.json'), notes = read(R + '/labels/notes.json'), severity = read(R + '/labels/severity.json');
const calls = [];
let skipped = 0;
for (const f of readdirSync(R + '/calls').sort()) {
  const c = read(R + '/calls/' + f), j = existsSync(R + '/judge/' + f) ? read(R + '/judge/' + f) : null;
  if (!labels[c.id] || !j) { skipped++; continue; }
  const { model, ...rest } = c;
  calls.push({ ...rest, truth: labels[c.id], judge: j.broken.filter(b => c.turns[+b.reply]?.who === 'agent').map(b => ({ reply: +b.reply, quote: String(b.quote ?? '').slice(0, 240), why: String(b.why ?? '').slice(0, 200) })) });
}
const used = new Set(calls.map(c => c.agent));
const agents = Object.fromEntries(Object.entries(AGENTS).filter(([k]) => used.has(k)).map(([k, a]) => [k, { name: a.name, maker: a.maker }]));
writeFileSync('site/data/calls.json', JSON.stringify({ meta: { ...notes, severity }, agents, calls }));
console.log(calls.length, 'calls exported,', skipped, 'skipped');
