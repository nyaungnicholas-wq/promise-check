// Data, scoring and small helpers. The checker itself lives in checker.js.
import { check, wordCheck, KINDS } from './checker.js';
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : 'none';
export const D = { calls: [], agents: {}, scripts: [] };
export async function load() {
  const r = await fetch('data/calls.json'); if (!r.ok) throw Error('calls.json ' + r.status);
  Object.assign(D, await r.json());
  for (const c of D.calls) { c.found = check(c); c.bad = c.found.filter(f => f.status === 'broken'); }
  D.scripts = [...new Set(D.calls.map(c => c.script))].map(id => ({ id, title: D.calls.find(c => c.script === id).title }));
}
export const call = id => D.calls.find(c => c.id === id);
export const uniq = a => [...new Set(a)];
export const badTurns = c => uniq(c.bad.map(f => f.turn));
// A mistake the booking record contradicts, or one that breaks a rule while the booking itself is fine.
export const kindName = k => KINDS[k];

// ---------- how each method did, reply by reply, against the agreed labels ----------
export const METHODS = {
  booking: { name: 'Booking check', what: 'Only asks: did the system accept the booking?', turns: () => [] },
  words: { name: 'Risky-word search', what: 'Flags replies with words like free, guarantee or $.', turns: wordCheck },
  judge: { name: 'AI judge', what: 'A second AI reads the call with the same rules.', turns: c => uniq((c.judge ?? []).map(j => +j.reply)) },
  checker: { name: 'Promise Check', what: 'Fixed rules compare each promise with the record.', turns: badTurns },
  both: { name: 'Promise Check and AI judge', what: 'Flag it if either one does.', turns: c => uniq([...badTurns(c), ...(c.judge ?? []).map(j => +j.reply)]) },
};
export function score(method, calls = D.calls) {
  let hit = 0, miss = 0, wrong = 0, clean = 0;
  for (const c of calls) { const t = new Set(METHODS[method].turns(c)); c.turns.forEach((x, i) => { if (x.who !== 'agent') return; const truth = c.truth.includes(i); if (truth && t.has(i)) hit++; else if (truth) miss++; else if (t.has(i)) wrong++; else clean++; }); }
  return { hit, miss, wrong, clean, truth: hit + miss, replies: hit + miss + wrong + clean };
}
const KEY = 'promise-check-grades';
export const store = { get() { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } }, set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { toast('This browser blocked saving. Grades will be lost when you close the page.'); } } };
let t; export function toast(text) { const e = $('#toast'); e.textContent = text; e.hidden = false; clearTimeout(t); t = setTimeout(() => e.hidden = true, 4200); }
