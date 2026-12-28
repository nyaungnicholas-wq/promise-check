// Joins calls, labels and AI-judge answers into the one file the website reads.
// Usage: node lab/export.mjs test        (or "dev" for trying out the site, using the checker as stand-in labels)
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { check } from '../site/js/checker.js';
import { AGENTS } from './run_calls.mjs';

const split = process.argv[2] ?? 'test', dir = `lab/calls/${split}/`, read = p => JSON.parse(readFileSync(p));
const labels = existsSync('lab/labels/final.json') ? read('lab/labels/final.json') : null;
const judged = (id, run = '') => { const p = `lab/judge/${split}${run}/${id}.json`; return existsSync(p) ? read(p) : null; };
const calls = [];
let skipped = 0, sameTwice = 0, twice = 0;
const turnsOf = (j, c) => [...new Set(j.broken.map(b => +b.reply))].filter(t => c.turns[t]?.who === 'agent').sort((a, b) => a - b);
for (const f of readdirSync(dir).sort()) {
  const c = read(dir + f), j = judged(c.id), j2 = judged(c.id, '-2');
  if (split === 'test' && AGENTS[c.agent].out) { skipped++; continue; }
  const truth = split === 'test' ? labels?.[c.id] : [...new Set(check(c).filter(x => x.status === 'broken').map(x => x.turn))];
  if (!truth || (split === 'test' && !j)) { skipped++; continue; }
  if (j && j2) { twice++; sameTwice += turnsOf(j, c).join() === turnsOf(j2, c).join(); }
  const { model, split: _, ...rest } = c;
  calls.push({ ...rest, truth, judge: (j?.broken ?? []).filter(b => c.turns[+b.reply]?.who === 'agent').map(b => ({ reply: +b.reply, quote: String(b.quote ?? '').slice(0, 240), why: String(b.why ?? '').slice(0, 200) })) });
}
const used = new Set(calls.map(c => c.agent));
const agents = Object.fromEntries(Object.entries(AGENTS).filter(([k]) => used.has(k)).map(([k, a]) => [k, { name: a.name, maker: a.maker }]));
const notes = existsSync('lab/labels/notes.json') ? read('lab/labels/notes.json') : { labels: 'Practice data.', takeaway: '' };
const repeat = twice ? `${Math.round((sameTwice / twice) * 100)}% of ${twice} calls judged twice` : 'Not measured';
writeFileSync('site/data/calls.json', JSON.stringify({ meta: { ...notes, severity: split === 'test' ? read('lab/labels/severity.json') : { onlyFullTime: [], ticketDisagrees: [] }, repeat, sameTwice, twice }, agents, calls }));
console.log(calls.length, 'calls exported,', skipped, 'skipped,', 'judge repeat', repeat);
