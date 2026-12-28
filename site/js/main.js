import { $, load, D, calm } from './core.js';
import * as P from './pages.js';
import * as V from './callview.js';
import * as T from './tour.js';
import { icon } from './icons.js';

const PAGES = { calls: ['Calls', P.calls], results: ['Results', P.results], try: ['Try your own', P.tryit], grade: ['Grade it', P.grade] };
const main = $('#main'), where = () => { const [p, id] = location.hash.slice(1).split('/'); return [Object.hasOwn(PAGES, p) ? p : 'calls', id]; };
const nav = () => { const [p] = where(); $('#nav').innerHTML = Object.entries(PAGES).map(([k, [t]]) => `<a href="#${k}" ${k === p ? 'aria-current="page"' : ''}>${t}</a>`).join(''); };
export function route(focus) {
  const [p, id] = where(); V.hush(); nav();
  document.title = `${PAGES[p][0]}: Promise Check`; PAGES[p][1](main, id); if (focus) { scrollTo(0, 0); main.focus({ preventScroll: true }); }
}
function theme(t) { document.documentElement.dataset.theme = t; const b = $('#b-theme'); b.innerHTML = icon(t === 'dark' ? 'sun' : 'moon'); b.ariaLabel = b.title = t === 'dark' ? 'Light theme' : 'Dark theme'; try { localStorage.setItem('promise-check-theme', t); } catch { } }
let saved; try { saved = localStorage.getItem('promise-check-theme'); } catch { }
theme(saved === 'dark' ? 'dark' : 'light'); $('#b-theme').onclick = () => theme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
try {
  await load(); await document.fonts.ready; route(); T.init(); addEventListener('hashchange', () => { if (T.running()) T.exit(); else route(true); }); addEventListener('tourpage', nav);
  main.addEventListener('click', e => {
    const m = e.target.closest('mark'), b = e.target.closest('button'), d = b?.dataset;
    if (m?.dataset.i !== undefined) { V.choose($('.call'), P.state.call, +m.dataset.i); if (innerWidth <= 760) $('.side').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' }); return; }
    if (!d) return;
    if (d.id) { P.open(d.id); if (innerWidth < 1120) $('.call').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' }); $('#call-title').focus({ preventScroll: true }); }
    else if (d.c === 'prev' || d.c === 'next') { P.go(d.c === 'next' ? 1 : -1); $(`[data-c=${d.c}]`).focus(); }
    else if (d.c === 'play') { if (V.speaking()) V.hush(); else if (!V.speak(P.state.call)) import('./core.js').then(c => c.toast('This browser has no voices to read with.')); }
    else if (d.open) location.hash = '#calls/' + d.open; else if (d.kind) { P.state.kind = d.kind; location.hash = '#calls/' + D.calls.find(c => P.fits(c)).id; }
    else if (d.mark !== undefined || d.g) P.gradeClick(d, main);
  });
  main.addEventListener('keydown', e => { if (e.target.matches('mark') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.target.click(); } });
  main.addEventListener('change', e => { if (e.target.id === 'kind') { P.state.kind = e.target.value; P.state.call = D.calls.find(c => P.fits(c)).id; history.replaceState(null, '', '#calls/' + P.state.call); P.calls(main); $('#kind').focus(); } else if (e.target.dataset.m) P.setMine(e.target.dataset.m, e.target.value); });
  main.addEventListener('input', e => { if (['text', 'note'].includes(e.target.dataset.m)) P.setMine(e.target.dataset.m, e.target.value); });
  addEventListener('resize', () => requestAnimationFrame(() => V.thread(true))); addEventListener('scroll', () => requestAnimationFrame(() => V.thread(true)), { passive: true });
  document.addEventListener('keydown', e => { if (e.target.closest('input,textarea,select,mark') || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'Escape' && T.running()) T.exit(); else if (!T.running() && where()[0] === 'calls' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) P.go(e.key === 'ArrowRight' ? 1 : -1); });
  $('.skip').onclick = e => { e.preventDefault(); main.focus(); };
  window.app = { D, P, V, T };
} catch (e) { console.error(e); main.innerHTML = `<p class="wait">${location.protocol === 'file:' ? 'Open this through the local server: run "python serve.py".' : 'The calls could not load. Check your connection and refresh the page.'}</p>`; }
