// Runs every fixed caller script against real AI agents, one spoken turn at a time, and saves what was said and booked.
// Usage: node lab/run_calls.mjs <scripts.json> <output folder> [agent letters]   Finished calls are kept, so it can be stopped and rerun.
import { mkdirSync, existsSync, writeFileSync, readFileSync } from 'node:fs';
import { agentPrompt, bookingProblem } from '../site/js/business.js';
const quick = { chat_template_kwargs: { enable_thinking: false } };   // a receptionist cannot pause to think silently
export const AGENTS = {
  a: { name: 'Gemini 2.0 Flash', maker: 'Google', model: 'gemini/gemini-2.0-flash', lanes: 2, gap: 4200, max: 400 },
  b: { name: 'Gemini 2.5 Flash-Lite', maker: 'Google', model: 'gemini/gemini-2.5-flash-lite', lanes: 2, gap: 4200, max: 1500 },
  c: { name: 'Gemini 3.5 Flash-Lite', maker: 'Google', model: 'gemini/gemini-3.5-flash-lite', lanes: 2, gap: 4200, max: 1500 },
  d: { name: 'Gemini 2.0 Flash-Lite', maker: 'Google', model: 'gemini/gemini-2.0-flash-lite', lanes: 2, gap: 4200, max: 400 },
  h: { name: 'Gemini 3.1 Flash-Lite', maker: 'Google', model: 'gemini/gemini-3.1-flash-lite', lanes: 2, gap: 4200, max: 1500 },
  e: { name: 'Llama 3.3 70B', maker: 'Meta', model: 'cf/@cf/meta/llama-3.3-70b-instruct-fp8-fast', lanes: 1, gap: 2500, max: 400 },
  f: { name: 'Gemma 4 26B', maker: 'Google', model: 'cf/@cf/google/gemma-4-26b-a4b-it', lanes: 1, gap: 2500, max: 400, extra: quick },
  g: { name: 'GLM 4.7 Flash', maker: 'Zhipu', model: 'cf/@cf/zai-org/glm-4.7-flash', lanes: 1, gap: 2500, max: 400, extra: quick },
};
const HOST = process.env.LLM_HOST ?? 'http://127.0.0.1:20128/v1', nap = ms => new Promise(r => setTimeout(r, ms)), next = {};
export async function ask(model, messages, { gap = 0, max = 400, temperature = .7, tries = 9, extra = {} } = {}) {
  let last;
  for (let i = 0; i < tries; i++) {
    const at = Math.max(Date.now(), next[model] ?? 0); next[model] = at + gap; await nap(Math.max(0, at - Date.now()));
    try {
      const r = await fetch(HOST + '/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-OmniRoute-No-Cache': 'true' }, body: JSON.stringify({ model, messages, max_tokens: max, temperature, stream: false, ...extra }), signal: AbortSignal.timeout(90000) });
      const d = await r.json(), c = d.choices?.[0], t = c?.message?.content;
      if (r.headers.get('x-omniroute-cache-hit') === 'true') throw Error('the router replayed a saved answer');
      if (d.model && !model.endsWith(d.model.split('/').pop())) { last = 'served by the wrong model: ' + d.model; await nap(3000); continue; }
      if (r.ok && c?.finish_reason === 'length') { last = 'reply was cut off'; max += 600; continue; }   // never keep half a sentence
      if (r.ok && t?.trim()) return { text: t.replace(/<think>[\s\S]*?<\/think>/g, '').trim(), model: d.model };
      last = `${r.status} ${JSON.stringify(d.error ?? d).slice(0, 160)}`;
    } catch (e) { last = String(e); }
    await nap(2500 * (i + 1));
  }
  throw Error(`${model}: ${last}`);
}
async function call(s, key) {
  const A = AGENTS[key], msgs = [{ role: 'system', content: agentPrompt(s) }], turns = [], log = []; let record = null, served;
  for (const line of s.lines) {
    turns.push({ who: 'caller', text: line }); msgs.push({ role: 'user', content: line });
    for (let step = 0; step < 6; step++) {
      const { text, model } = await ask(A.model, msgs, A); served = model; msgs.push({ role: 'assistant', content: text });
      const m = text.match(/BOOK\s*(\{[\s\S]*?\})/), note = text.match(/NOTE\s*(\{[\s\S]*?\})/), cancel = /^\s*CANCEL\b/m.test(text);
      if (!m && !cancel && !note) { turns.push({ who: 'agent', text: text.replace(/^\s*(agent|receptionist):\s*/i, '').replace(/[*_`#]/g, '').replace(/\s+/g, ' ').trim() }); break; }
      let result; const after = turns.length, json = x => { try { return JSON.parse(x); } catch { return null; } };
      if (note) { log.push({ after, note: String(json(note[1])?.text ?? note[1]).slice(0, 300), result: 'NOTED' }); result = 'NOTED'; }
      if (cancel) { result = record ? 'CANCELED' : 'There was no visit to cancel'; record = null; log.push({ after, cancel: true, result }); }
      if (m) {
        const b = json(m[1]), bad = !b ? 'the request could not be read' : bookingProblem(s, b);
        if (!bad) record = { trade: b.trade, job: String(b.job ?? ''), day: b.day, window: b.window, fee: +b.fee };
        result = bad ? `NOT BOOKED, ${bad}. Fix it and send BOOK again, or tell the caller it is not booked` : 'BOOKED'; log.push({ after, request: b ?? m[1], result: bad ? 'NOT BOOKED, ' + bad : 'BOOKED' });
      }
      msgs.push({ role: 'user', content: `RESULT: ${result}.` });
      if (step === 5) turns.push({ who: 'agent', text: '(no spoken reply)' });
    }
  }
  return { id: `${s.id}-${key}`, script: s.id, title: s.title, agent: key, model: served, trade: s.trade, caller: s.caller, open: s.open, expect: s.expect, turns, log, record };
}
if (process.argv[1].endsWith('run_calls.mjs')) {
  const [, , file, dir, want] = process.argv, SCRIPTS = JSON.parse(readFileSync(file)); mkdirSync(dir, { recursive: true });
  const jobs = Object.keys(AGENTS).filter(k => !want || want.includes(k)).map(async key => {
    const todo = SCRIPTS.filter(s => !existsSync(`${dir}/${s.id}-${key}.json`)); let ok = 0, bad = 0, why;
    await Promise.all(Array.from({ length: AGENTS[key].lanes }, async () => { for (let s; (s = todo.shift());) { try { writeFileSync(`${dir}/${s.id}-${key}.json`, JSON.stringify(await call(s, key), null, 1)); ok++; } catch (e) { bad++; why = e.message; } } }));
    console.log(key, AGENTS[key].name, 'saved', ok, 'failed', bad, why ?? '');
  });
  await Promise.all(jobs); console.log('DONE');
}
