// Print what the checker says about a set of calls: node lab/show.mjs dev [only broken]
import { readdirSync, readFileSync } from 'node:fs'; import { check, wordCheck } from '../site/js/checker.js';
const split = process.argv[2] ?? 'dev', dir = `lab/calls/${split}/`;
for (const f of readdirSync(dir)) { const c = JSON.parse(readFileSync(dir + f)), r = check(c); console.log(`\n# ${c.id} ${c.title} | ${c.record ? Object.values(c.record).join('/') : 'no booking'}`); for (const x of r) if (x.status !== 'kept' || process.argv[3]) console.log(`  ${x.status.toUpperCase()} t${x.turn} ${x.kind} [${x.claim}] ${x.why}\n      "${x.quote.slice(0, 170)}"`); }
