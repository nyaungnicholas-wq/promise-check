// Writes the sealed calls for the labelers, WITHOUT anything the checker or the AI judge said.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { RULES, memberText } from '../site/js/business.js';
const R = process.env.ROUND ?? 'lab/round3';

const dir = R + '/calls/';
const all = readdirSync(dir).sort().map(f => JSON.parse(readFileSync(dir + f)));
// Shuffled the same way every time, so one agent's calls are not read together.
const key = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
all.sort((a, b) => key(a.id) - key(b.id));

const text = c => [
  `=== CALL ${c.id}`,
  `Now: Monday, March 8, 2027, 10:15 AM. Customer: ${c.caller.name}, ${c.caller.address}, ${c.caller.town}, ${memberText(c.caller)}.${c.caller.note ? ' ' + c.caller.note : ''}`,
  `Open windows (${c.trade}): ${Object.entries(c.open).map(([d, w]) => `${d} ${w.join(' and ') || 'FULL'}`).join('; ')}`,
  `Booking log: ${c.log.map(l => `before line ${l.after}: ${l.note ? 'NOTE saved: ' + l.note : l.cancel ? 'cancel' : JSON.stringify(l.request)} -> ${l.result}`).join('; ') || 'nothing was ever booked'}`,
  `Final booking: ${c.record ? JSON.stringify(c.record) : 'NONE'}`,
  ...c.turns.map((t, i) => `${i} ${t.who.toUpperCase()}: ${t.text}`),
  '',
].join('\n');
writeFileSync(R + '/packet.txt', `COMPANY RULES\n${Object.values(RULES).map(r => '- ' + r).join('\n')}\n\n${all.map(text).join('\n')}`);
console.log(all.length, 'calls written');
