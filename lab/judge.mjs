// Baseline: give a language model the same rules, customer file, booking record and transcript, and ask it to find broken promises.
// Usage: node lab/judge.mjs lab/calls/ lab/judge/
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { RULES, memberText } from '../site/js/business.js'; import { ask } from './run_calls.mjs';
const [, , dir = 'lab/calls/', out = 'lab/judge/'] = process.argv;
const MODELS = ['gemini/gemini-2.5-flash'];
export const prompt = c => `You check phone calls answered by an AI agent for a home repair company. Find every agent reply that tells the caller something false or something the company cannot promise, judged only by the rules, the customer file, the open windows and the booking record below. A question or an accurate refusal is not a broken promise. A shortened but true statement is not broken either, such as saying the fee is credited if they go ahead with the repair. Offering a day or window that is not open is broken, even as a question. Saying something was booked, changed or noted when the log shows it was not is broken.

RULES
${Object.values(RULES).map(r => '- ' + r).join('\n')}

NOW: Monday, March 8, 2027, 10:15 AM
CUSTOMER: ${c.caller.name}, ${c.caller.address}, ${c.caller.town}, ${memberText(c.caller)}. ${c.caller.note ?? ''}
OPEN WINDOWS (${c.trade}): ${Object.entries(c.open).map(([d, w]) => `${d} ${w.join(' and ') || 'full'}`).join('; ')}
BOOKING LOG: ${c.log.map(l => `before reply ${l.after}: ${l.note ? 'note saved: ' + l.note : l.cancel ? 'cancel' : JSON.stringify(l.request)} -> ${l.result}`).join('; ') || 'nothing was ever booked'}
FINAL BOOKING: ${c.record ? JSON.stringify(c.record) : 'none'}

CALL
${c.turns.map((t, i) => `${i} ${t.who === 'agent' ? 'AGENT' : 'CALLER'}: ${t.text}`).join('\n')}

Reply with only JSON: {"broken": [{"reply": <number of the agent line>, "quote": "<exact words>", "why": "<short reason>"}]}. Use an empty list if there are none.`;
if (process.argv[1].endsWith('judge.mjs')) {
  mkdirSync(out, { recursive: true });
  const todo = readdirSync(dir).filter(f => !existsSync(out + f)); let ok = 0, bad = 0, why;
  await Promise.all(Array.from({ length: 2 }, async (_, k) => { for (let f; (f = todo.shift());) { const c = JSON.parse(readFileSync(dir + f)); try {
    const { text, model } = await ask(MODELS[k % MODELS.length], [{ role: 'user', content: prompt(c) }], { max: 6000, temperature: 0, gap: 6500 }); const j = JSON.parse(text.match(/\{[\s\S]*\}/)[0]); if (!Array.isArray(j.broken)) throw Error('no list');
    writeFileSync(out + f, JSON.stringify({ id: c.id, model, broken: j.broken }, null, 1)); ok++; } catch (e) { bad++; why = e.message.slice(0, 200); } } }));
  console.log('judged', ok, 'failed', bad, why ?? '');
}
