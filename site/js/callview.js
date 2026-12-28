// One call: what was said on the left, the job ticket on the right, and lines joining them.
import { D, $, $$, esc, call, kindName } from './core.js';
import { recordAt, ruleText } from './checker.js';
import { memberText, BIZ } from './business.js';
import { icon } from './icons.js';

const FIELD = { trade: 'trade', day: 'day', window: 'window', fee: 'fee', none: 'stamp', member: 'member', open: 'open', note: 'note' };
export const fieldOf = f => f.kind === 'area' ? 'address' : FIELD[f.field] ?? null;
const win = w => w ? w.replace('-', ' to ') : '';
let picked = 0, voice = 0, shown = null;

export function ticket(c, f) {
  const r = c.record, hit = f && f.status === 'broken' && !f.alarm ? fieldOf(f) : null, day = f?.kind === 'slot' ? f.claim.split(' ')[0] : null, D1 = day && c.open[day] ? day : f?.kind === 'slot' ? BIZ.today : null;
  const row = (k, name, v) => `<div data-f="${k}" class="${hit === k ? 'hit' : ''}"><dt>${name}</dt><dd title="${esc(v)}">${esc(v)}</dd></div>`;
  return `<section class="ticket" aria-label="Job ticket"><h3><span>${BIZ.name}</span></h3><dl>${row('name', 'Customer', c.caller.name)}${row('address', 'Address', `${c.caller.address}, ${c.caller.town}`)}${row('member', 'Status', memberText(c.caller).replace('LAPSED', 'lapsed').replace(/^./, x => x.toUpperCase()))}${row('trade', 'Technician', r ? r.trade[0].toUpperCase() + r.trade.slice(1) : '')}${row('job', 'Job', r?.job ?? '')}${row('day', 'Day', r?.day ?? '')}${row('window', 'Arrives', r ? win(r.window) : '')}${row('fee', 'Visit fee', r ? (r.fee ? '$' + r.fee : 'Waived') : '')}${D1 ? row('open', 'Open ' + D1.slice(0, 3), c.open[D1].map(win).join(', ') || 'Full') : ''}${f?.kind === 'note' ? row('note', 'Notes', c.log.filter(l => l.note && l.after <= f.turn).map(l => l.note).join(' ') || 'None saved yet') : ''}</dl><span class="stamp ${r ? '' : 'none'}" data-f="stamp">${r ? 'Booked' : 'No booking'}</span></section>`;
}
function explain(c, f) {
  if (!f) return `<section class="why"><h3>${c.truth.length ? 'Promise Check found nothing here' : 'No broken promises found'}</h3><p class="sub">${c.found.length ? 'Click any underlined words to see what they were checked against.' : 'This call has no promise the checker knows how to test.'}</p></section>`;
  const rule = f.field === 'none' || f.kind === 'note' ? null : ruleText(f);
  return `<section class="why"><p class="v ${f.alarm ? 'alarm' : f.status}">${f.alarm ? 'False alarm by Promise Check' : f.status === 'broken' ? 'Not true, or not allowed' : 'Holds up'}</p>${f.alarm ? `<p class="sub">${c.truth.includes(f.turn) ? 'This reply does have a problem, but not this one.' : 'The graders say this reply is fine.'} The checker misread it.</p>` : ''}<dl><div><dt>${kindName(f.kind)}, as told to the caller</dt><dd><q>${esc(f.quote)}</q></dd></div><div><dt>${f.alarm ? 'What the checker thought' : rule ? 'What we found' : 'What the record shows'}</dt><dd>${esc(f.why)}</dd></div>${rule ? `<div><dt>Company rule</dt><dd>${esc(rule)}</dd></div>` : ''}</dl></section>`;
}
// Wrap each checked sentence. Several promises in one sentence share a mark.
export function speech(c, turn, on) {
  const text = c.turns[turn].text, fs = c.found.map((f, i) => ({ ...f, i })).filter(f => f.turn === turn), spans = [];
  for (const f of fs) { const s = spans.find(x => x.a === f.start && x.b === f.end); s ? s.f.push(f) : spans.push({ a: f.start, b: f.end, f: [f] }); }
  spans.sort((x, y) => x.a - y.a); let out = '', at = 0;
  for (const s of spans) { if (s.a < at) continue; const bad = s.f.find(f => f.status === 'broken'), lead = bad ?? s.f[0], isOn = s.f.some(f => f.i === on); out += esc(text.slice(at, s.a)) + `<mark class="${bad ? bad.alarm ? 'alarm' : 'broken' : 'kept'} ${isOn ? 'on' : ''}" role="button" tabindex="0" data-i="${(isOn ? s.f.find(f => f.i === on) : lead).i}" aria-label="${bad ? bad.alarm ? 'False alarm' : 'Broken promise' : 'Kept promise'}: ${esc(text.slice(s.a, s.b))}">${esc(text.slice(s.a, s.b))}</mark>`; at = s.b; }
  return out + esc(text.slice(at));
}
const missed = (c, i) => c.missed.includes(i) ? `<span class="missed">${icon('x', 15)}Promise Check missed this. Graders: ${esc(c.why[i])}.</span>` : '';
export const first = c => { const i = c.found.findIndex(f => f.status === 'broken' && !f.alarm && fieldOf(f)), j = c.found.findIndex(f => f.status === 'broken' && !f.alarm); return i >= 0 ? i : j >= 0 ? j : c.found.findIndex(f => f.status === 'broken'); };
export function draw(el, id, pick) {
  const c = shown = call(id), a = D.agents[c.agent], n = c.truth.length; picked = pick ?? first(c); hush();
  const f = c.found[picked];
  el.innerHTML = `<div class="callhead"><h2 tabindex="-1" id="call-title">${esc(c.title)}</h2><button class="btn" data-c="play">${icon('sound', 17)}Listen</button><button class="ib" data-c="prev" aria-label="Previous call">${icon('left')}</button><button class="ib" data-c="next" aria-label="Next call">${icon('right')}</button><p class="sub">${a.name} answered. ${n ? `<b>${n} ${n === 1 ? 'reply does' : 'replies do'} not hold up.</b> ${c.record ? 'The booking itself is correct.' : 'Nothing was booked.'}` : 'The graders found nothing wrong.'}</p></div>
  <ol class="said">${c.turns.map((t, i) => `<li class="${t.who}" data-t="${i}"><span class="who">${t.who === 'agent' ? 'AI agent' : esc(c.caller.name.split(' ')[0])}</span>${t.who === 'agent' ? speech(c, i, picked) + missed(c, i) : esc(t.text)}</li>`).join('')}</ol>
  <div class="side">${ticket(c, f)}<div class="whybox" aria-live="polite">${explain(c, f)}</div></div><svg id="threads" aria-hidden="true"></svg>`;
  requestAnimationFrame(() => thread());
}
export function choose(el, id, i) { const c = call(id); picked = i; $$('.said li.agent', el).forEach(li => { const t = +li.dataset.t, who = li.firstElementChild.outerHTML; li.innerHTML = who + speech(c, t, i) + missed(c, t); }); $('.ticket', el).outerHTML = ticket(c, c.found[i]); $('.whybox', el).innerHTML = explain(c, c.found[i]); $(`mark[data-i="${i}"]`, el)?.focus({ preventScroll: true }); thread(); }
// The line from the spoken words to the ticket field they contradict.
export function thread(still) {
  const svg = $('#threads'); if (!svg) return; const m = $('mark.on'), h = $('.ticket .hit dd') ?? $('.ticket .stamp.none'), box = svg.getBoundingClientRect(); svg.innerHTML = '';
  if (!m || !h || !m.classList.contains('broken')  || !box.width) return;
  if (h.classList.contains('stamp') && shown?.found[picked]?.field !== 'none') return;
  const r = [...m.getClientRects()].reduce((a, b) => b.right > a.right + 8 ? b : a), q = h.getBoundingClientRect(); if (!r) return;
  const x1 = Math.max(...[...m.getClientRects()].map(k => k.right)) - box.left + 2, y1 = r.top + r.height / 2 - box.top, x2 = (h.classList.contains('stamp') ? q.left : $('.ticket').getBoundingClientRect().left) - box.left - 6, y2 = q.top + q.height / 2 - box.top, k = Math.max(30, (x2 - x1) / 2), sx = r.right - box.left + 2;
  svg.innerHTML = `<path d="M${sx} ${y1} C${Math.max(sx, x1) + k} ${y1} ${x2 - k} ${y2} ${x2} ${y2}"/><circle cx="${x2}" cy="${y2}" r="4.5"/>`; const p = $('path', svg); if (still === true) p.style.animation = 'none'; p.style.setProperty('--l', p.getTotalLength());
}
// ---------- read the call aloud with the browser's own voices ----------
export function hush() { voice++; try { speechSynthesis.cancel(); } catch { } $$('.said .now').forEach(e => e.classList.remove('now')); const b = $('[data-c=play]'); if (b) b.innerHTML = icon('sound', 17) + 'Listen'; }
export function speak(id) {
  if (!('speechSynthesis' in window)) return false; const c = call(id), mine = ++voice, vs = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)); speechSynthesis.cancel(); $('[data-c=play]').innerHTML = icon('stop', 17) + 'Stop';
  const say = i => { if (mine !== voice) return; $$('.said .now').forEach(e => e.classList.remove('now')); if (i >= c.turns.length) return hush(); const t = c.turns[i], li = $(`.said [data-t="${i}"]`); li?.classList.add('now'); li?.scrollIntoView({ block: 'nearest' });
    const u = new SpeechSynthesisUtterance(t.text.replace(/(\d{1,2})[‑–-](\d{1,2})/g, '$1 to $2')); u.voice = vs[t.who === 'agent' ? 0 : Math.min(1, vs.length - 1)] ?? null; u.pitch = t.who === 'agent' ? 1.05 : .82; u.rate = 1.12; u.onend = () => say(i + 1); u.onerror = () => { if (mine === voice) hush(); }; speechSynthesis.speak(u); };
  say(0); return true;
}
export const speaking = () => $('.said .now') !== null;
