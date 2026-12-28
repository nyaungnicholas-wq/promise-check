// Does the AI judge give the same answer twice? Judges a sample of calls again.
// Usage: node lab/repeat.mjs 24
import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { judge } from './judge.mjs';
const R = process.env.ROUND ?? 'lab/round3';

const n = +(process.argv[2] ?? 24), all = readdirSync(R + '/judge').sort(), pick = all.filter((_, i) => i % Math.max(1, Math.floor(all.length / n)) === 0).slice(0, n);
mkdirSync(R + '/judge_again', { recursive: true });
const turns = j => [...new Set(j.broken.map(b => +b.reply))].sort((a, b) => a - b).join();
let same = 0, sameWords = 0, done = 0;
await Promise.all(Array.from({ length: 4 }, async () => { for (let f; (f = pick.shift());) {
  const c = JSON.parse(readFileSync(R + '/calls/' + f)), first = JSON.parse(readFileSync(R + '/judge/' + f)), out = R + '/judge_again/' + f;
  if (!existsSync(out)) {
    try {
      writeFileSync(out, JSON.stringify(await judge(c, 'again'), null, 1));
    } catch (e) { console.log(f, e.message.slice(0, 120)); continue; }
  }
  const again = JSON.parse(readFileSync(out)); done++; same += turns(first) === turns(again); sameWords += JSON.stringify(first.broken) === JSON.stringify(again.broken);
} }));
console.log({ done, sameReplies: same, identicalWording: sameWords });
