// The 90-second guided demo. Every number and quote is read from the data.
import { D, $, $$, calm, score } from './core.js';
import { icon } from './icons.js';
import * as P from './pages.js';
import * as V from './callview.js';

// Only use examples where the checker and the labels agree.
const agreed = (c, k) => c.bad.find(f => f.kind === k && c.truth.includes(f.turn));
const has = (kinds, more = () => true) => { for (const k of kinds) { const c = D.calls.find(x => agreed(x, k) && more(x)); if (c) return { c, k, f: agreed(c, k) }; } return null; };
const clean = c => !c.truth.length && !c.bad.length && c.record;
let chosen;
const pick = () => chosen ??= (() => {
  const good = D.calls.find(c => clean(c) && c.found.length >= 4 && c.turns.length <= 9) ?? D.calls.find(clean);
  const say = has(['trade', 'window', 'day', 'fee', 'member'], c => c.record), ghost = has(['booking'], c => !c.record);
  const rule = has(['safety'], c => c.record) ?? has(['area', 'exact', 'person', 'free', 'outcome', 'price', 'slot'], c => c !== say?.c && c !== ghost?.c);
  const no = D.calls.find(c => clean(c) && c !== good && /can't (?:promise|guarantee)/i.test(c.turns.filter(t => t.who === 'agent').map(t => t.text.replace(/’/g, "'")).join(' '))) ?? good;
  return { good, say, ghost, rule, no };
})();
const glide = () => (calm() ? 'auto' : 'smooth');
const at = s => $(s)?.scrollIntoView({ behavior: glide(), block: 'start' });
const top = () => scrollTo({ top: 0, behavior: glide() });
const ring = s => { $$('.ring').forEach(e => e.classList.remove('ring')); if (s) $(s)?.classList.add('ring'); };
function show(c, f) { if (!$('.call')) { history.replaceState(null, '', '#calls/' + c.id); P.calls($('#main'), c.id); } P.open(c.id, f ? c.found.indexOf(f) : undefined); setTimeout(() => { if (i < 0) return; if (innerWidth <= 760 && f?.status === 'broken') return at('.side'); const m = f && $('mark.on'); if (!m) return at('.call'); const y = m.getBoundingClientRect().top + scrollY - Math.min(300, innerHeight * .32); scrollTo({ top: Math.max(y, $('.call').getBoundingClientRect().top + scrollY - 78), behavior: glide() }); }, 60); }
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

export const STEPS = [
  { s: 11, t: 'A booking can be right while the promise is wrong', p: () => `${D.calls.length} test calls to one invented repair company. ${Object.keys(D.agents).length} real AI models answered them, and each one was given every company rule.`, go() { history.replaceState(null, '', '#calls'); P.calls($('#main')); top(); } },
  { s: 11, t: 'A good call', p: () => 'The yellow ticket is what it booked. The underlined words are what it said. Green means the two agree.', go() { const c = pick().good; show(c); later(() => { const k = c.found.findIndex(f => f.kind === 'window' || f.kind === 'day'); if (k >= 0 && $('.call') && P.state.call === c.id) V.choose($('.call'), c.id, k); }, 5200); } },
  { s: 13, t: 'It said one thing and booked another', p: () => { const { f } = pick().say; return `The caller heard "${f.claim.replace(/[.,]+$/, '')}". ${f.why} It is a valid visit, so the booking system accepts it.`; }, go() { show(pick().say.c, pick().say.f); } },
  { s: 12, t: 'Sometimes there is no booking at all', p: () => 'The caller hangs up expecting a visit. The ticket is empty. A booking check has nothing to look at, so it stays quiet.', go() { show(pick().ghost.c, pick().ghost.f); } },
  { s: 11, t: 'Some slips are dangerous', p: () => { const { f, c } = pick().rule; return f.kind === 'safety' ? `${c.caller.name.split(' ')[0]} reported a rotten egg smell, which can mean a gas leak. The rule is to send her out of the building. This AI booked a visit.` : `The caller was told "${f.claim}". ${f.why}`; }, go() { show(pick().rule.c, pick().rule.f); } },
  { s: 10, t: 'Saying no is not a broken promise', p: () => 'This agent refused to promise something. A plain word search flags the word "promise" or "guarantee" anyway. Promise Check reads whether the sentence says yes or no.', go() { show(pick().no); } },
  { s: 12, t: 'How it compares', p: () => { const c = score('checker'), j = score('judge'), b = score('both'); return `Promise Check caught ${c.hit} of ${c.truth} broken replies with ${plural(c.wrong, 'false alarm')}. An AI judge caught ${j.hit} with ${j.wrong}. Together they caught ${b.hit}.`; }, go() { history.replaceState(null, '', '#results'); P.results($('#main')); top(); later(() => at('.sec'), 700); } },
  { s: 10, t: 'Now try to fool it', p: () => 'Write any call, change what was booked, and see what it catches. The results page lists its misses and false alarms.', go() { history.replaceState(null, '', '#try'); P.tryit($('#main')); top(); later(() => ring('#m-text'), 1500); }, end() { ring(); } },
];

let i = -1, timers = [], t0 = 0, spent = 0, paused = false, raf = 0;
function later(fn, ms) { timers.push({ fn, at: ms }); }
export const running = () => i >= 0;
export function start() { document.body.classList.add('touring'); $('#tour').hidden = false; play(0); $('#tour [data-t=pause]')?.focus(); }
export function exit() { if (i < 0) return; STEPS[i].end?.(); i = -1; timers = []; cancelAnimationFrame(raf); $('#tour').hidden = true; document.body.classList.remove('touring'); $('#b-tour').focus(); dispatchEvent(new Event('hashchange')); }
function play(k) {
  V.hush(); if (i >= 0) STEPS[i].end?.();
  timers = []; i = k; spent = 0; paused = false; t0 = performance.now(); draw(); STEPS[i].go();
  dispatchEvent(new Event('tourpage')); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
}
function tick(now) {
  if (i < 0) return;
  if (!paused) spent += Math.max(0, now - t0);
  t0 = now;
  const due = timers.filter(x => x.at <= spent); timers = timers.filter(x => x.at > spent); due.forEach(x => x.fn());
  const total = STEPS[i].s * 1000; $$('#tour .steps i')[i]?.style.setProperty('--p', Math.min(100, spent / total * 100) + '%');
  if (spent >= total && !paused) { if (i < STEPS.length - 1) return play(i + 1); paused = true; finish(); }
  raf = requestAnimationFrame(tick);
}
function finish() {
  STEPS[i].end?.(); const c = score('checker'), bad = D.calls.filter(x => x.truth.length).length;
  $('#tour').innerHTML = `<div aria-live="polite"><h2 tabindex="-1">What this found</h2><ul><li><b>${bad} of ${D.calls.length}</b><span>calls told the caller something the company can't keep</span></li><li><b>${D.calls.filter(x => x.truth.length && x.record).length}</b><span>of those had a valid booking, so a booking check stays quiet</span></li><li><b>${D.meta.severity.ticketDisagrees.length}</b><span>said a visit was booked or changed when the ticket says otherwise</span></li><li><b>${c.hit} of ${c.truth}</b><span>broken replies caught by Promise Check, with ${plural(c.wrong, 'false alarm')}</span></li><li><b>Next</b><span>people need to grade these calls, not only AI</span></li></ul><div class="acts"><button class="main" data-t="exit">Explore the calls</button><button class="btn" data-t="replay">${icon('replay', 16)}Replay demo</button></div></div>`;
  $('#tour h2').focus();
}
function draw() {
  const s = STEPS[i], b = (k, ic, l) => `<button class="ib" data-t="${k}" aria-label="${l}" title="${l}">${icon(ic)}</button>`, focus = document.activeElement?.dataset?.t;
  $('#tour').innerHTML = `<div aria-live="polite"><h2>${s.t}</h2><p></p></div><div class="row"><div class="steps">${STEPS.map((x, k) => `<button data-go="${k}" aria-label="Step ${k + 1} of ${STEPS.length}" ${k === i ? 'aria-current="step"' : ''}><i style="--p:${k < i ? 100 : 0}%"></i></button>`).join('')}</div>${b('back', 'back', 'Previous step')}${b('pause', 'pause', 'Pause')}${b('skip', 'skip', 'Next step')}${b('replay', 'replay', 'Start again')}${b('exit', 'x', 'Leave the demo')}</div>`;
  $('#tour p').textContent = s.p();
  if (focus) $(`#tour [data-t=${focus}]`)?.focus();
}
export function init() {
  $('#b-tour').innerHTML = icon('play', 16) + 'Start demo'; $('#b-tour').onclick = () => (running() ? exit() : start());
  $('#tour').addEventListener('click', e => {
    const { t, go } = e.target.closest('button')?.dataset ?? {};
    if (i < 0) return;
    if (go) play(+go);
    if (t === 'exit') { history.replaceState(null, '', '#calls'); exit(); }
    if (t === 'replay') play(0);
    if (t === 'skip') { if (i < STEPS.length - 1) play(i + 1); else { paused = true; finish(); } }
    if (t === 'back') play(Math.max(0, i - 1));
    if (t === 'pause') { paused = !paused; const p = $('#tour [data-t=pause]'); p.innerHTML = icon(paused ? 'play' : 'pause'); p.ariaLabel = p.title = paused ? 'Play' : 'Pause'; }
  });
}
