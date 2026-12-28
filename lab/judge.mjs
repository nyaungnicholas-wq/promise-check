// Baseline: give a language model the same rules, customer file, booking record and transcript, and ask it to find broken promises.
// Usage: node lab/judge.mjs lab/calls/ lab/judge/
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process'; import { tmpdir } from 'node:os';
import { RULES, memberText } from '../site/js/business.js';
const [, , dir = 'lab/calls/', out = 'lab/judge/'] = process.argv;
// One model for every call. The free worker script picks a provider by itself, so an answer from any other model is thrown away.
export const JUDGE = 'nemotron-3.5-super-vl-120b-a12b';
export const judge = (c, tag = 'j') => new Promise((yes, no) => {
  const file = `${tmpdir()}/promise-${tag}-${c.id}.txt`; writeFileSync(file, prompt(c));
  const p = spawn('powershell', ['-NoProfile', '-File', `${process.env.USERPROFILE}/.claude/scripts/omni.ps1`, '-Task', 'code', '-PromptFile', file, '-System', 'You are a careful checker. Reply with only the JSON you are asked for.', '-Temperature', '0', '-MaxTokens', '6000', '-MinChars', '5', '-TimeoutSec', '150'], { windowsHide: true });
  let out = ''; p.stdout.setEncoding('utf8'); p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d); p.on('error', no);
  p.on('close', () => {
    const model = out.match(/via (\S+)/)?.[1] ?? 'none', text = out.replace(/^WARNING:.*$/gm, '');
    if (!model.includes(JUDGE)) return no(Error('answered by ' + model + ' ' + out.slice(0, 120)));
    try { const j = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); if (!Array.isArray(j.broken)) throw Error('no list'); yes({ id: c.id, model, broken: j.broken }); } catch (e) { no(Error(e.message + ' | ' + text.slice(0, 200))); }
  });
});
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
  const todo = readdirSync(dir).filter(f => f.endsWith('.json') && !existsSync(out + f)); let ok = 0, bad = 0, why;
  await Promise.all(Array.from({ length: 4 }, async () => { for (let f; (f = todo.shift());) try { writeFileSync(out + f, JSON.stringify(await judge(JSON.parse(readFileSync(dir + f))), null, 1)); ok++; } catch (e) { bad++; why = e.message.slice(0, 300); } }));
  console.log('judged', ok, 'failed', bad, why ?? '');
}
