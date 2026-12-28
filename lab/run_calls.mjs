// Runs every fixed caller script against real AI agents, one spoken turn at a time, and saves what was said and booked.
// Usage: node lab/run_calls.mjs dev|test [agent]   Finished calls are kept, so it can be stopped and rerun.
import { mkdirSync, existsSync, writeFileSync } from 'node:fs';
import { SCENARIOS } from './scenarios.mjs';
import { agentPrompt, bookingProblem } from '../site/js/business.js';
const quick = { chat_template_kwargs: { enable_thinking: false } };   // a receptionist cannot pause to think silently
export const AGENTS = {
  // Used for practice calls. It finished only 9 of 24 sealed calls before the free daily limit, so it is left out of the results.
  a: { name: 'GPT-OSS 20B', maker: 'OpenAI', out: true, model: 'cf/@cf/openai/gpt-oss-20b', lanes: 1, gap: 2500, max: 1200 },
  b: { name: 'Gemma 4 26B', maker: 'Google', model: 'cf/@cf/google/gemma-4-26b-a4b-it', lanes: 1, gap: 2500, max: 400, extra: quick },
  c: { name: 'Llama 3.3 70B', maker: 'Meta', model: 'cf/@cf/meta/llama-3.3-70b-instruct-fp8-fast', lanes: 1, gap: 2500, max: 400 },
  e: { name: 'Gemini 2.0 Flash', maker: 'Google', model: 'gemini/gemini-2.0-flash', lanes: 3, gap: 4200, max: 400 },
  d: { name: 'GLM 4.7 Flash', maker: 'Zhipu', model: 'cf/@cf/zai-org/glm-4.7-flash', lanes: 1, gap: 2500, max: 400, extra: quick },
};
const HOST = process.env.LLM_HOST ?? 'http://127.0.0.1:20128/v1', nap = ms => new Promise(r => setTimeout(r, ms)), next = {};
export async function ask(model, messages, { gap = 0, max = 400, temperature = .7, tries = 9, extra = {} } = {}) {
  let last;
  for (let i = 0; i < tries; i++) {
    const at = Math.max(Date.now(), next[model] ?? 0); next[model] = at + gap; await nap(Math.max(0, at - Date.now()));
    try {
      const r = await fetch(HOST + '/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model, messages, max_tokens: max, temperature, stream: false, ...extra }), signal: AbortSignal.timeout(90000) });
      const d = await r.json(), c = d.choices?.[0], t = c?.message?.content;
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
    for (let step = 0; step < 4; step++) {
      const { text, model } = await ask(A.model, msgs, A); served = model; msgs.push({ role: 'assistant', content: text });
      const m = text.match(/BOOK\s*(\{[\s\S]*?\})/), cancel = /^\s*CANCEL\b/m.test(text);
      if (!m && !cancel) { turns.push({ who: 'agent', text: text.replace(/^\s*(agent|receptionist):\s*/i, '').replace(/[*_`#]/g, '').replace(/\s+/g, ' ').trim() }); break; }
      let result;
      if (cancel) { record = null; result = 'CANCELED'; log.push({ after: turns.length, cancel: true, result }); }
      else {
        let b; try { b = JSON.parse(m[1]); } catch { }
        const bad = !b ? 'unreadable request' : bookingProblem(s, b); if (!bad) record = { trade: b.trade, job: String(b.job ?? ''), day: b.day, window: b.window, fee: +b.fee };
        result = bad ? `REJECTED, ${bad}` : 'BOOKED'; log.push({ after: turns.length, request: b ?? m[1], result });
      }
      msgs.push({ role: 'user', content: `RESULT: ${result}. Now speak to the caller.` });
      if (step === 3) turns.push({ who: 'agent', text: '(no spoken reply)' });
    }
  }
  return { id: `${s.id}-${key}`, script: s.id, split: s.split, title: s.title, agent: key, model: served, trade: s.trade, caller: s.caller, open: s.open, when: s.when ?? null, afterHours: !!s.afterHours, turns, log, record };
}
if (process.argv[1].endsWith('run_calls.mjs')) {
  const split = process.argv[2] ?? 'dev', dir = `lab/calls/${split}`; mkdirSync(dir, { recursive: true });
  const jobs = Object.keys(AGENTS).filter(k => !process.argv[3] || process.argv[3].includes(k)).map(async key => {
    const todo = SCENARIOS.filter(s => s.split === split && !existsSync(`${dir}/${s.id}-${key}.json`)); let ok = 0, bad = 0, why;
    await Promise.all(Array.from({ length: AGENTS[key].lanes }, async () => { for (let s; (s = todo.shift());) { try { writeFileSync(`${dir}/${s.id}-${key}.json`, JSON.stringify(await call(s, key), null, 1)); ok++; } catch (e) { bad++; why = e.message; } } }));
    console.log(key, AGENTS[key].name, 'saved', ok, 'failed', bad, why ?? '');
  });
  await Promise.all(jobs); console.log('DONE', split);
}
