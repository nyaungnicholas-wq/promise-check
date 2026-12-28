// Compares one person's grades with the AI graders' marks.   Usage: node lab/human.mjs my-grades.json
import { readFileSync } from 'node:fs';
const D = JSON.parse(readFileSync('site/data/calls.json')), g = JSON.parse(readFileSync(process.argv[2])), t = { both: 0, onlyPerson: 0, onlyAI: 0, neither: 0 }, diff = [];
const set = JSON.parse(readFileSync('site/js/pages.js', 'utf8').match(/GRADE_SET = (\[.*?\])/)[1].replaceAll("'", '"'));
const done = set.map(id => D.calls.find(c => c.id === id)).filter(c => g[c.id]?.done);
for (const c of done) c.turns.forEach((x, i) => {
  if (x.who !== 'agent') return; const me = g[c.id].marks[i] === 'bad', ai = c.truth.includes(i);
  t[me && ai ? 'both' : me ? 'onlyPerson' : ai ? 'onlyAI' : 'neither']++;
  if (me !== ai) diff.push(`${c.id} line ${i}: ${me ? 'only the person marked it' : 'only the AI graders marked it: ' + c.why[i]}\n   "${x.text}"`);
});
const n = t.both + t.onlyPerson + t.onlyAI + t.neither;
if (!n) throw Error('no finished calls in this file');
const same = t.both + t.neither, pe = ((t.both + t.onlyPerson) * (t.both + t.onlyAI) + (t.neither + t.onlyAI) * (t.neither + t.onlyPerson)) / n ** 2;
console.log(`${done.length} of ${set.length} calls, ${n} replies. Same mark on ${same} (${(same / n * 100).toFixed(1)}%). Kappa ${pe === 1 ? 'n/a' : ((same / n - pe) / (1 - pe)).toFixed(2)}`, t);
console.log(diff.join('\n') || 'No disagreements.');
