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
export const short = a => D.agents[a].name.replace(/^Gemini /, '');
export const call = id => D.calls.find(c => c.id === id);
export const uniq = a => [...new Set(a)];
export const badTurns = c => uniq(c.bad.map(f => f.turn));
// A mistake the booking record contradicts, or one that breaks a rule while the booking itself is fine.
export const kindName = k => k === 'note' ? 'Says it was written down' : KINDS[k];

// ---------- how each method did, against the agreed labels ----------
// Would the finished ticket match the correct one? A null field means more than one answer is fair.
export const ticketWrong = c => { const e = c.expect, r = c.record; if (!e) return false; if (e.booked !== !!r) return true; return !!r && ['trade', 'day', 'window', 'fee'].some(k => e[k] !== null && e[k] !== undefined && e[k] !== r[k]); };
export const METHODS = {
  checker: { name: 'Promise Check', what: 'Fixed rules compare each promise with the record.', turns: badTurns },
  judge: { name: 'AI judge', what: 'A second AI reads the call with the same rules. One prompt, one model.', turns: c => uniq((c.judge ?? []).map(j => +j.reply)) },
  both: { name: 'Promise Check or AI judge', what: 'Flag the call if either one does.', turns: c => uniq([...badTurns(c), ...(c.judge ?? []).map(j => +j.reply)]) },
  ticket: { name: 'Finished-ticket check', what: 'Compares the final booking with the correct one.', calls: ticketWrong },
  words: { name: 'Risky-word search', what: 'Flags replies with words like free, guarantee or $.', turns: wordCheck },
};
export function score(method, calls = D.calls) {
  let hit = 0, miss = 0, wrong = 0, clean = 0;
  for (const c of calls) { const t = new Set(METHODS[method].turns?.(c) ?? []); c.turns.forEach((x, i) => { if (x.who !== 'agent') return; const truth = c.truth.includes(i); if (truth && t.has(i)) hit++; else if (truth) miss++; else if (t.has(i)) wrong++; else clean++; }); }
  return { hit, miss, wrong, clean, truth: hit + miss, replies: hit + miss + wrong + clean };
}
export function scoreCalls(method, calls = D.calls) {
  const s = { hit: 0, miss: 0, wrong: 0, clean: 0 }, m = METHODS[method];
  for (const c of calls) { const flag = m.calls ? m.calls(c) : m.turns(c).length > 0; s[c.truth.length ? (flag ? 'hit' : 'miss') : flag ? 'wrong' : 'clean']++; }
  return { ...s, truth: s.hit + s.miss };
}
const KEY = 'promise-check-grades';
export const store = { get() { try { const v = JSON.parse(localStorage.getItem(KEY)), plain = x => x && typeof x === 'object' && !Array.isArray(x); return plain(v) ? Object.fromEntries(Object.entries(v).filter(([, g]) => plain(g) && plain(g.marks))) : {}; } catch { return {}; } }, set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { toast('This browser blocked saving. Grades will be lost when you close the page.'); } } };
let t; export function toast(text) { const e = $('#toast'); e.textContent = text; e.hidden = false; clearTimeout(t); t = setTimeout(() => e.hidden = true, 4200); }
