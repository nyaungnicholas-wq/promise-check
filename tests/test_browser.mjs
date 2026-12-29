// Opens the real site in a browser and uses it. Run: node tests/test_browser.mjs [screenshot folder] [names]
// Needs the local server running and the "playwright" package (set PLAYWRIGHT to its folder if it is elsewhere).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const URL = process.env.SITE ?? 'http://localhost:8494/', OUT = process.argv[2] ?? 'tests/shots', only = process.argv[3];
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium' });
const ok = (v, text) => { if (!v) throw Error(text); };
const eq = (a, b, text) => ok(JSON.stringify(a) === JSON.stringify(b), `${text}: got ${JSON.stringify(a)}, wanted ${JSON.stringify(b)}`);

async function open({ size = [1440, 900], hash = '', phone = false, dark = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: phone, isMobile: phone, acceptDownloads: true });
  const p = await ctx.newPage(); p.errors = [];
  if (dark) await p.addInitScript(() => localStorage.setItem('promise-check-theme', 'dark'));
  p.on('pageerror', e => p.errors.push('page: ' + e.message));
  p.on('console', m => m.type() === 'error' && p.errors.push(m.text()));
  p.on('request', r => { if (!r.url().startsWith(URL) && !/^(data|blob):/.test(r.url())) p.errors.push('outside request ' + r.url()); });
  await p.goto(URL + hash); await p.waitForFunction(() => window.app, null, { timeout: 15000 });
  p.shot = n => p.screenshot({ path: `${OUT}/${n}.png` });
  p.flat = async () => ok(await p.evaluate(w => document.documentElement.scrollWidth <= w, size[0]), 'no sideways scroll');
  return p;
}

const T = {
  async calls() {
    const p = await open(); await p.waitForTimeout(700); await p.shot('calls');
    const data = await p.evaluate(() => app.D.calls.map(c => ({ id: c.id, title: c.title, n: c.truth.length, slip: c.bad.some(f => !f.alarm), alarm: c.bad.some(f => f.alarm), missed: c.missed.length, booked: !!c.record })));
    eq(await p.locator('.cell').count(), data.filter(c => c.n).length, 'opens on the calls with a problem');
    await p.locator('#kind').selectOption('all'); eq(await p.locator('.cell').count(), data.length, 'one row per call');
    for (const c of data) {
      await p.locator(`[data-id="${c.id}"]`).click(); const t = await p.locator('.call').innerText();
      ok(t.includes(c.title), c.id + ' title'); ok(!/undefined|NaN|\bnull\b/.test(t), c.id + ' has a broken value');
      eq(/Booked/.test(await p.locator('.stamp').innerText()), c.booked, c.id + ' stamp'); eq(await p.locator('mark.broken').count() > 0, c.slip, c.id + ' highlights'); eq(await p.locator('mark.alarm').count() > 0, c.alarm, c.id + ' false alarms are marked'); eq(await p.locator('.missed').count(), c.missed, c.id + ' misses are marked');
      ok((await p.locator('.why').innerText()).length > 20, c.id + ' explanation');
    }
    const first = data.find(c => c.slip); await p.locator(`[data-id="${first.id}"]`).click(); await p.waitForTimeout(600);
    const other = p.locator('mark:not(.on)').first(), which = await other.getAttribute('data-i'); await other.focus(); await p.keyboard.press('Enter'); eq(await p.locator('mark.on').getAttribute('data-i'), which, 'keyboard picks a promise');
    const options = await p.locator('#kind option').evaluateAll(o => o.map(x => [x.value, +x.textContent.match(/\((\d+)/)[1]]));
    for (const [k, n] of options) { await p.locator('#kind').selectOption(k); eq(await p.locator('.cell').count(), n, 'filter ' + k); }
    await p.locator('#kind').selectOption(''); const was = await p.locator('#call-title').innerText(); const id0 = await p.locator('.cell[aria-current=true]').getAttribute('data-id'); await p.locator('[data-c=next]').click(); ok(await p.locator('.cell[aria-current=true]').getAttribute('data-id') !== id0, 'next moves on'); await p.locator('[data-c=prev]').click(); eq(await p.locator('#call-title').innerText(), was, 'next then previous');
    const tops = await p.locator('.score b').allInnerTexts(); eq(tops.map(Number), await p.evaluate(() => { const b = app.D.calls.filter(c => c.truth.length); return [app.D.calls.length, b.length, b.filter(c => c.record).length, app.D.meta.unsaved.filter(id => app.D.calls.find(c => c.id === id).record).length]; }), 'headline numbers');
    await p.locator('#kind').selectOption('false'); ok(p.url().endsWith(await p.locator('.cell[aria-current=true]').getAttribute('data-id')), 'the link follows the filter');
    await p.goto(URL + '#calls/u07-d'); await p.waitForTimeout(200); await p.locator('mark.alarm').first().click(); eq(await p.locator('.ticket .hit').count(), 0, 'no red circle on a false alarm'); await p.goto(URL + '#toString'); await p.waitForTimeout(200); ok(await p.locator('.hero').isVisible(), 'odd link still opens');
    await p.locator('[data-c=play]').click(); ok(/Stop/.test(await p.locator('[data-c=play]').innerText()) || await p.locator('#toast').isVisible(), 'Listen starts or explains'); await p.waitForTimeout(300); await p.flat(); return [p, `${data.length} calls opened, ${options.length} filters`];
  },
  async results() {
    const p = await open({ hash: '#results' }); await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}/results.png`, fullPage: true });
    // Recount every number on the page from the raw file.
    const d = await (await p.request.get(URL + 'data/calls.json')).json(), odd = c => d.meta.wrongReason[c.id] ?? [], flags = await p.evaluate(() => Object.fromEntries(app.D.calls.map(c => [c.id, [...new Set(c.bad.map(f => f.turn))]]))), J = c => (c.judge ?? []).map(j => j.reply);
    for (const [n, how] of [[2, { judge: J, checker: c => flags[c.id].filter(t => !odd(c).includes(t)), both: c => [...J(c), ...flags[c.id].filter(t => !odd(c).includes(t))] }], [1, { judge: J, v1: c => c.v1 }]]) {
      const rows = await p.locator(`#test${n} tbody tr`).evaluateAll(r => Object.fromEntries(r.map(x => [x.dataset.m, x.innerText.replace(/\s+/g, ' ')])));
      for (const [m, f] of Object.entries(how)) {
        let hit = 0, truth = 0, wrong = 0, ch = 0, ct = 0, cw = 0;
        for (const c of d.calls.filter(c => c.test === n)) { const s = new Set(f(c)); truth += c.truth.length; if (m === 'checker' || m === 'both') wrong += odd(c).length; for (const t of s) c.truth.includes(t) ? hit++ : wrong++; if (c.truth.length) { ct++; ch += s.size > 0; } else cw += s.size > 0; }
        for (const want of [`${ch} of ${ct} `, `${ch} of ${ch + cw} `, `${hit} of ${truth} ${wrong} false`]) ok(rows[m].includes(want), `test ${n} ${m}: page says "${rows[m]}", recount says "${want}"`);
      }
    }
    ok(!/undefined|NaN/.test(await p.locator('main').innerText()), 'broken value'); const b = p.locator('[data-kind]').first(); if (await b.count()) { await b.click(); await p.waitForSelector('.call h2'); ok(await p.locator('#kind').inputValue(), 'kind link filters the board'); } await p.flat(); return [p, ''];
  },
  async tryit() {
    const p = await open({ hash: '#try' }), set = async v => { await p.locator('#m-text').fill(v); return (await p.locator('.out').innerText()); }; await p.waitForTimeout(300); await p.shot('try');
    ok(/Broken: exact arrival time/.test(await p.locator('.out').innerText()), 'sample call'); ok(/No broken promises/.test(await set("Agent: I can't promise noon, only the 12 to 4 window.")), 'a refusal is fine');
    ok(/1 broken promise/.test(await set("Agent: You're all set for Tuesday between 12 and 4.")), 'wrong day'); await p.locator('#m-day').selectOption('Tuesday'); ok(/No broken promises/.test(await p.locator('.out').innerText()), 'changing the ticket clears it');
    await p.locator('#m-booked').selectOption('no'); ok(/No booking was ever made/.test(await p.locator('.out').innerText()), 'nothing booked');
    ok(/No note had been saved/.test(await set("Agent: I've added a note about the gate.")), 'missing note'); await p.locator('#m-note').fill('Side gate sticks, push hard'); ok(/No broken promises/.test(await p.locator('.out').innerText()), 'saving the note clears it');
    const evil = await set('Agent: <img src=x onerror=alert(1)> The visit is free. <b>bold</b>'); ok(evil.includes('<img') && await p.locator('.out img').count() === 0, 'pasted code is shown as text'); await set('Agent: hello'); ok(/Add a line/.test(await set('Caller: I smell gas')), 'no agent line'); ok(/too long/.test(await set('Agent: ' + 'Okay. '.repeat(300) + 'The visit is free.')), 'long line is admitted'); await set(''); await set('x '.repeat(9000)); await p.flat(); return [p, ''];
  },
  async grade() {
    const p = await open({ hash: '#grade' }); ok(!/broken promise|Promise Check flagged/i.test(await p.locator('.said').innerText()), 'answers hidden'); ok(/Nicholas Nyaung/.test(await p.locator('footer').innerText()) && await p.locator('footer .by a').count() === 4, 'name and links'); await p.locator('[data-mark]').first().click(); eq(await p.locator('[data-mark]').first().getAttribute('aria-pressed'), 'true', 'mark'); await p.shot('grade');
    await p.locator('[data-g=done]').click(); ok(/1 of \d+ calls graded/.test(await p.locator('main').innerText()), 'progress'); await p.reload(); await p.waitForFunction(() => window.app); ok(/1 of \d+ calls graded/.test(await p.locator('main').innerText()), 'grades survive reload');
    ok(!/You agree/.test(await p.locator('main').innerText()), 'agreement hidden until the end');
    let logs = 0; for (let i = 0; i < 19; i++) { logs += await p.locator('.grade .log').count(); if (i === 18) ok(!/You agree/.test(await p.locator('main').innerText()), 'still hidden at 19'); await p.locator('[data-g=done]').click(); }
    ok(logs >= 10, 'saved actions are shown'); ok(/20 of 20 calls graded.*You agree/s.test(await p.locator('main').innerText()), 'agreement shown after the last call');
    const [file] = await Promise.all([p.waitForEvent('download'), p.locator('[data-g=export]').click()]); const { execFileSync } = await import('node:child_process'); const rep = execFileSync('node', ['lab/human.mjs', await file.path()], { encoding: 'utf8' }); ok(/^20 of 20 calls, /.test(rep) && /onlyPerson: 1\b/.test(rep), 'saved file can be compared');
    const q = await p.context().newPage(); await q.addInitScript(() => { Storage.prototype.setItem = () => { throw Error('blocked'); }; }); await q.goto(URL + '#grade'); await q.waitForFunction(() => window.app); await q.evaluate(() => app.D.calls.length); await q.locator('[data-mark]').last().click(); const mark = await q.locator('[data-mark]').last().getAttribute('aria-pressed'); eq(mark, 'true', 'grading works when saving is blocked'); return [p, ''];
  },
  async demo() {
    const p = await open(), seen = []; eq(await p.evaluate(() => app.T.STEPS.reduce((s, x) => s + x.s, 0)), 90, 'demo length'); await p.locator('#b-tour').click(); await p.locator('[data-t=pause]').click(); const w = () => p.evaluate(() => document.querySelector('#tour .steps i').style.getPropertyValue('--p')), a = await w(); await p.waitForTimeout(600); eq(await w(), a, 'pause'); await p.locator('[data-t=pause]').click();
    for (let i = 0; i < 8; i++) { await p.locator('#tour [data-go]').nth(i).click(); await p.waitForTimeout(i === 1 ? 6200 : 2200); seen.push(await p.locator('#tour h2').innerText()); eq(seen.at(-1), await p.evaluate(i => app.T.STEPS[i].t, i), 'step title'); ok(!/undefined|null|NaN/.test(await p.locator('#tour').innerText()), 'step ' + (i + 1) + ' text'); await p.shot('demo-' + (i + 1)); }
    const at = () => p.evaluate(() => [...document.querySelectorAll('#tour .steps button')].findIndex(b => b.ariaCurrent)); await p.locator('[data-t=back]').click(); eq(await at(), 6, 'back'); await p.locator('[data-t=replay]').click(); eq(await at(), 0, 'replay'); await p.locator('[data-t=skip]').click(); eq(await at(), 1, 'skip'); await p.locator('#tour [data-go]').nth(7).focus(); await p.keyboard.press('Enter'); eq(await p.evaluate(() => document.activeElement.dataset.go), '7', 'focus stays on the step');
    await p.locator('[data-t=skip]').click(); await p.waitForTimeout(300); await p.shot('demo-end'); ok(/What this found/.test(await p.locator('#tour').innerText()), 'closing summary'); await p.locator('[data-t=exit]').click(); ok(!await p.locator('#tour').isVisible(), 'exit'); eq(await p.evaluate(() => document.activeElement.id), 'b-tour', 'focus returns to Start demo'); await p.locator('#b-tour').click(); await p.locator('#nav a').last().click(); await p.waitForTimeout(300); ok(!await p.locator('#tour').isVisible() && await p.locator('.grade').isVisible(), 'choosing a page ends the demo'); return [p, seen.length + ' steps'];
  },
  async phone() { const p = await open({ size: [390, 844], phone: true }); await p.waitForTimeout(400); await p.shot('phone-1'); await p.flat(); await p.locator('.cell.bad').first().click(); await p.waitForTimeout(900); await p.shot('phone-2'); await p.flat(); await p.locator('mark').last().click(); await p.waitForTimeout(900); ok(await p.evaluate(() => Math.abs(document.querySelector('.side').getBoundingClientRect().top) < 300), 'tapping words shows the answer'); for (let i = 0; i < 9; i++) await p.locator('[data-c=next]').click(); ok(await p.evaluate(() => { const b = document.querySelector('.board').getBoundingClientRect(), c = document.querySelector('.cell[aria-current=true]').getBoundingClientRect(); return c.top >= b.top - 2 && c.bottom <= b.bottom + 2; }), 'the list follows the call'); for (const h of ['results', 'try', 'grade']) { await p.goto(URL + '#' + h); await p.waitForTimeout(400); await p.shot('phone-' + h); await p.flat(); } await p.locator('#b-tour').click(); await p.waitForTimeout(1500); await p.shot('phone-demo'); return [p, '']; },
  async dark() { const p = await open({ dark: true, size: [1180, 800] }); await p.waitForTimeout(600); await p.shot('dark'); await p.locator('#b-theme').click(); eq(await p.evaluate(() => document.documentElement.dataset.theme), 'light', 'theme'); await p.flat(); return [p, '']; },
};
let bad = 0;
await Promise.all(Object.keys(T).filter(k => !only || only.split(',').includes(k)).map(async k => {
  const t = Date.now();
  try { const [p, note] = await T[k](); if (p.errors.length) throw Error('console: ' + [...new Set(p.errors)].slice(0, 4).join(' | ')); console.log('PASS', k, ((Date.now() - t) / 1000).toFixed(0) + 's', note); } catch (e) { bad++; console.log('FAIL', k, String(e.message).slice(0, 500)); }
}));
await browser.close(); console.log(bad ? `BROWSER TESTS FAILED: ${bad}` : 'BROWSER TESTS OK'); process.exit(bad ? 1 : 0);
