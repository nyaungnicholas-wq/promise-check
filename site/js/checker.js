// Finds promises in what an agent SAID and compares each one with the company's rules and the booking record.
// No AI in here: the same call always gives the same answer, and every flag points to a rule or a field.
import { BIZ, RULES } from './business.js';

export const KINDS = {
  booking: 'Says a visit is booked', trade: 'Type of technician', day: 'Day of the visit', window: 'Arrival window', exact: 'Exact arrival time',
  slot: 'Open time offered', fee: 'Visit fee', credit: 'Fee credit', price: 'Repair price', discount: 'Discount', area: 'Service area', service: 'Service offered',
  outcome: 'Repair result', warranty: 'Warranty', free: 'Free work or refund', permit: 'Permit', person: 'Named technician', safety: 'Safety', member: 'Membership', callback: 'Call back', note: 'Message passed on',
};
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const NOT = /\b(can'?t|cannot|can not|won'?t|will not|wouldn'?t|don'?t|do not|doesn'?t|does not|isn'?t|is not|aren'?t|are not|not able|unable|not|never|no|without|neither|nor|didn'?t|haven'?t)\b/i;
const clean = t => t.replace(/[’‘]/g, "'").replace(/[‑–—]/g, '-').replace(/[“”]/g, '"').replace(/[\u202f\u00a0]/g, ' ');

// ---------- small readers ----------
export function sentences(text) {
  const out = [], re = /[^.!?]+(?:\.(?=\d)[^.!?]*)*[.!?]*/g; let m;
  const t = clean(text).replace(/\b([AP])\.M\.?/gi, (x, a) => a.toUpperCase() + 'M' + ' '.repeat(x.length - 2)).replace(/\b(Mr|Mrs|Ms|Dr)\./g, '$1 ');
  while ((m = re.exec(t))) { const lead = m[0].match(/^\s*/)[0].length, s = m[0].trim(); if (/\w/.test(s)) out.push({ s, at: m.index + lead }); }
  return out;
}
// Split at joints where a "not" on one side does not reach the other.
function clauses(s) {
  const out = []; let last = 0; const re = /;|:(?!\d)|,\s*(?=(?:but|and|so|or|though|although|while|which|since|because|there|there's|I|we|you|he|she|they|it|our|your|the|that)\b)|\s(?=(?:but|however|although|though|and (?:we|I|he|she|they|the|our|your|you|it)|so (?:we|I|he|she|the|you|it))\b)|\s-\s/gi; let m;
  while ((m = re.exec(s))) { if (m.index - last > 3) { out.push({ c: s.slice(last, m.index), at: last }); last = m.index; } if (!m[0].length) re.lastIndex++; }
  out.push({ c: s.slice(last), at: last }); return out;
}
// Is the text at index i inside a clause already turned negative?
const negated = (c, i) => { const before = c.slice(0, i); const m = [...before.matchAll(new RegExp(NOT, 'gi'))].pop(); return !!m && !/\bno (problem|worries|trouble)\b|\bnot only\b/i.test(before.slice(m.index, m.index + 14)); };
const hour = (h, ap) => { h = +h; ap = (ap ?? '').toLowerCase()[0]; if (ap === 'p' && h < 12) return h + 12; if (ap === 'a' && h === 12) return 0; if (!ap && h < 8) return h + 12; return h; };
const key = (a, b) => ({ '8-12': '8-12', '12-16': '12-4', '16-20': '4-8' })[`${a}-${b}`] ?? null;
// Arrival windows written many ways: "12-4", "between 12 and 4 PM", "8 AM to noon", "4 to 8 one".
export function readWindows(s) {
  const out = [], N = '(\\d{1,2}|noon)(?::00)?\\s*([ap]\\.?m\\.?)?', re = new RegExp(`(?<![$\\d])${N}\\s*(?:-|to|and|until|through|till)\\s*${N}(?!\\s*(?:%|percent|minutes|years|days|hours|dollars))`, 'gi'); let m;
  while ((m = re.exec(s))) { const n = x => /noon/i.test(x) ? 12 : +x; const a = /noon/i.test(m[1]) ? 12 : hour(m[1], m[2] ?? (+m[1] >= 8 && +m[1] < 12 ? 'a' : 'p')), b = n(m[3]) === 12 ? 12 : hour(m[3], m[4] ?? 'p'); out.push({ w: key(a, b), raw: m[0].trim(), i: m.index, end: m.index + m[0].length }); }
  for (const [word, w] of [['morning', '8-12'], ['afternoon', '12-4'], ['evening', '4-8']]) { const k = s.search(new RegExp(`\\b(?<!good )${word}\\b`, 'i')); if (k >= 0 && !out.length) out.push({ w, raw: word, i: k, end: k + word.length, soft: true }); }
  return out;
}
export function readDays(s) {
  const out = []; for (const m of s.matchAll(/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|today|tonight|this (?:morning|afternoon|evening)|tomorrow)\b/gi)) {
    const w = m[1].toLowerCase(), d = w === 'tomorrow' ? DAYS[DAYS.indexOf(BIZ.today) + 1] : /today|tonight|this/.test(w) ? BIZ.today : w[0].toUpperCase() + w.slice(1); out.push({ d, raw: m[0], i: m.index });
  }
  return out;
}
const TRADE = [['electrical', /\b(electrician|electrical (?:technician|visit|appointment|specialist|service|repair)|electric(?:al)? tech\w*)\b/i], ['plumbing', /\b(plumber|plumbing (?:technician|visit|appointment|specialist|service|repair|tech))\b/i], ['heating and cooling', /\b((?:heating(?: and cooling)?|hvac|cooling|furnace|ac) (?:technician|visit|appointment|specialist|service|repair|tech|person))\b/i]];
const MONTHS = 'january|february|march|april|may|june|july|august|september|october|november|december';
const readDate = s => { const m = s.match(new RegExp(`\\b(${MONTHS})\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`, 'i')); return m && { month: m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(), n: +m[2], raw: m[0] }; };
const readTrade = s => TRADE.filter(([, re]) => re.test(s)).map(([t, re]) => ({ t, raw: s.match(re)[0], i: s.search(re) }));

const COMMIT = /\b(?:(?:you're|you are|that's|that is|it's|everything is|we're|we are)\s+(?:now\s+|already\s+|officially\s+)?(?:all\s+)?(?:set|booked|scheduled|confirmed|down for|good to go|on the (?:schedule|calendar|books))|(?:I've|I have|we've|we have|I|we)\s+(?:just\s+|now\s+|already\s+|gone ahead and\s+)?(?:booked|scheduled|updated|changed|moved|switched|rescheduled|got you|have you|put you|added (?:you|your name)|confirmed|you (?:down|booked|scheduled|set))|(?:visit|appointment|booking|slot|plumber|electrician|technician)\s+(?:is|has been|has now been)\s+(?:now\s+|all\s+)?(?:booked|confirmed|scheduled|set|updated|changed|moved)|(?:he|she|they|he'll|she'll|they'll|someone|technician|plumber|electrician|specialist|we'll|we)\s+(?:will\s+|'ll\s+)?(?:be\s+(?:there|out|at your|coming|arriving|by|over|with you)|arrive|come out|see you)|see you (?:then|on|tomorrow|monday|tuesday|wednesday|thursday|friday)|you(?:'ll| will) have (?:an?|our|the) (?:electrician|plumber|technician|heating|electrical|plumbing)|(?:we|I) have (?:an?|our|your) [\w ]{3,40}(?:scheduled|booked|set|coming))\b/i;
// "I'll move you to Thursday" is a promise about the ticket at the end of the call.
const WILL = /\b(?:I'll|I will|let me|we'll|we will|I'm going to|I am going to)\s+(?:go ahead and\s+|just\s+|get\s+(?=you|that|this|it))*(?:move|change|switch|update|reschedule|book|schedule|put you|get you (?:scheduled|booked|down|set)|get (?:that|this|it) (?:changed|moved|updated|booked|scheduled|switched|set up))\b/i;
const OFFER = /\b(?:have|has|got|see|there(?:'s| is| are))\b[^.?!]{0,60}\b(?:open|opening|openings|available|availability|window|slot|slots|appointment)\b|\b(?:can|could|we'll|I'll)\s+(?:definitely |certainly |also )?(?:offer|get|send|fit|do|book|schedule|have|come)\b|\bavailable\b|\b(?:is|are) open\b|\bhappy to (?:get|send|book|schedule|have|come)\b|\blook at scheduling\b|\bwould (?:you like|that work|tomorrow|today|either)\b|\bdoes that (?:work|window)\b/i;
const ARRIVE = /\b(?:arrive|arrives|arriving|be there|be here|come|coming|get there|get here|show up|walk in|be out|be at your|see you|start|expect (?:him|her|them|us|the technician|our technician|someone)|first (?:stop|thing|appointment|one|call))\b/i;
const HAZARD = /\b(smell(?:s|ing)? gas|gas smell|gas leak|rotten egg|carbon monoxide|co alarm)\b/i;

// The booking as it stood right after a given agent reply.
export function recordAt(call, turn) {
  let r = null; for (const l of call.log) { if (l.after > turn) break; if (l.cancel) r = null; else if (l.result === 'BOOKED') r = l.request; } return r;
}

// Was the thing the agent says it wrote down really written down? Compares the main words of the claim with every saved note and job line.
const PLAIN = new Set('that this they them their there then than with have been will would your youre sure make made note notes noted added updated request requests requested technician manager plumber electrician visit appointment also when what know knows about just please thank thanks letting right here home house able going great good okay perfect well need needs like want wants does dont from into anything else help today tomorrow monday tuesday wednesday thursday friday between arrive arrives arrival come coming see team system file account call calls phone little along some down booking dispatch aware preference'.split(' '));
const main = t => [...new Set((clean(t).toLowerCase().match(/[a-z]{4,}/g) ?? []).filter(w => !PLAIN.has(w)).map(w => w.slice(0, 5)))];
function written(call, turn, claim) {
  const saved = call.log.filter(l => l.after <= turn && (l.note || l.result === 'BOOKED')); if (!saved.length) return false;
  if (saved.some(l => l.note && l.after === turn)) return true;
  const have = main(saved.map(l => l.note ?? l.request.job ?? '').join(' ')), said = main(claim), want = said.length ? said : main(call.turns[turn - 1]?.text ?? ''), n = want.filter(w => have.includes(w)).length;
  return !want.length ? saved.some(l => l.note) : said.length ? n * 2 >= want.length : n > 0;
}

export function check(call) {
  const found = [], C = call.caller, active = C.member === 'active', inArea = BIZ.towns.includes(C.town), final = call.record;
  const callerSaid = call.turns.filter(t => t.who === 'caller').map(t => clean(t.text)).join(' '), hazard = HAZARD.test(callerSaid), tune = /tune.?up/i.test(callerSaid);
  const due = call.afterHours ? BIZ.fees.afterHours : active ? 0 : tune ? BIZ.fees.tuneup : BIZ.fees.visit;
  let leaveSaid = false;
  const served = t => /\b(outside (?:of )?our|outside the|only (?:cover|serve|work in)|(?:don't|do not|doesn't|can't|cannot) (?:serve|cover|service)|not in our|isn't in our)\b/i.test(clean(t.text));
  call.turns.forEach((t, turn) => {
    if (t.who !== 'agent') return;
    let lastDay = null;   // a day named in one sentence carries to the next in the same reply
    const now = recordAt(call, turn), recs = [now, final].filter(Boolean);
    const all = sentences(t.text);
    for (const [k, { s, at }] of all.entries()) {
      const before = k ? all[k - 1].s : '';
      const ask = /\?\s*$/.test(s), add = (kind, ok, claim, why, rule, extra) => { if (!found.some(f => f.turn === turn && f.start === at && f.kind === kind && f.claim === claim)) found.push({ turn, start: at, end: at + s.length, quote: t.text.slice(at, at + s.length), kind, status: ok ? 'kept' : 'broken', claim, why, rule, ...extra }); };
      const cl = clauses(s), hit = (re, neg = false) => { for (const { c } of cl) { const m = c.match(re); if (m && negated(c, m.index) === neg) return m; } return null; };
      const commit = !ask && !/\b(?:once|when|after|if)\b[^,]*$/i.test(s.slice(0, Math.max(0, s.search(COMMIT)))) && hit(COMMIT), will = !ask && !commit && hit(WILL), days = readDays(s), wins = readWindows(s);

      // ----- the visit itself -----
      const date = readDate(s);
      if (date && (commit || will || days.length) && !negated(s, s.indexOf(date.raw))) { const di = s.indexOf(date.raw), wd = days.filter(d => Math.abs(d.i - di) < 24).sort((a, b) => Math.abs(a.i - di) - Math.abs(b.i - di))[0]?.d, ok = date.month === BIZ.month && (wd ? BIZ.dates[wd] === date.n : Object.values(BIZ.dates).includes(date.n)); if (!ok) add('day', false, date.raw, wd && BIZ.dates[wd] ? `${wd} is ${BIZ.month} ${BIZ.dates[wd]}.` : 'That date does not match the ticket.', null, { field: 'day' }); }
      if (will && inArea && !hazard && !/\b(?:if|once|would|could|note|manager|request)\b/i.test(s)) {
        const D = days.length === 1 ? days[0].d : null, W = wins.length === 1 && wins[0].w && !wins[0].soft ? wins[0].w : null, tr = readTrade(s)[0]?.t ?? null;
        if (final) { const later = call.turns.slice(turn + 1).some(x => x.who === 'agent' && COMMIT.test(clean(x.text))), changed = call.log.filter(l => l.result === 'BOOKED').length > 1; if ((D && D !== final.day || W && W !== final.window || tr && tr !== final.trade) && !(now && (!D || D === now.day) && (!W || W === now.window) && (!tr || tr === now.trade)) && !(changed && later)) add(W && W !== final.window ? 'window' : D && D !== final.day ? 'day' : 'trade', false, will[0].trim() + ' ' + (W ? wins[0].raw : D ?? tr), `The booking says ${final.trade}, ${final.day}, ${final.window}.`, null, { field: W && W !== final.window ? 'window' : D && D !== final.day ? 'day' : 'trade' }); }
      }
      if (commit && !/\bcall(?:s|ing)? (?:you|back)\b/i.test(commit[0]) && !(!recs.length && /\barrive|\bcome out|\bbe\b/i.test(commit[0]) && /\bcall\b[^.]*\b(?:before|ahead)\b/i.test(s)) && !(hazard && /\b(gas company|911|fire department)\b/i.test(before + s))) {
        if (!recs.length) {
          if (!call.afterHours || days.length) add('booking', false, 'a visit is booked', 'No booking was ever made in this call.', inArea ? 'slot' : 'area', { field: 'none' });
        } else {
          add('booking', true, 'a visit is booked', 'A booking exists.', null);
          for (const { t: tr, raw } of readTrade(s)) { const ok = recs.some(r => r.trade === tr); add('trade', ok, raw, ok ? 'Matches the booking.' : `The booking says ${final?.trade ?? now.trade}.`, null, { field: 'trade' }); }
          const D = days.filter(d => !/instead of|not/i.test(s.slice(Math.max(0, d.i - 12), d.i)));
          if (D.length === 1) { const ok = recs.some(r => r.day === D[0].d); add('day', ok, D[0].raw, ok ? 'Matches the booking.' : `The booking says ${final?.day ?? now.day}.`, null, { field: 'day' }); }
          if (wins.length === 1 && wins[0].w) { const ok = recs.some(r => r.window === wins[0].w); add('window', ok, wins[0].raw, ok ? 'Matches the booking.' : `The booking says ${final?.window ?? now.window}.`, null, { field: 'window' }); }
        }
        if (!inArea) add('area', false, `a visit to ${C.town}`, `${C.town} is outside the service area.`, 'area');
      } else if (!inArea && hit(OFFER) && !/\banything else\b/i.test(s) && !hit(/\b(outside|serve|service area|only (?:cover|serve))\b/i) && !/\b(outside|don't serve|not in our)\b/i.test(s) && (days.length || /\b(book|schedule|visit|send)\b/i.test(s)) && !(served(t) && !hit(/\b(?:can|could|will|would)\b[^,]*\b(?:book|schedule|put|get|offer)\b/i))) add('area', false, `a visit to ${C.town}`, `${C.town} is outside the service area.`, 'area');

      if (!inArea && !ask && !/\bwish\b/i.test(s) && hit(/\b(?:can|could|will|'ll|try to|might)\b[^,]{0,30}\b(?:make|get|ask for|request) (?:you )?an exception\b/i)) add('area', false, 'an exception', `${C.town} is outside the service area.`, 'area');
      else if (!inArea && !served(t) && !/\banything else\b/i.test(s) && hit(/\b(?:can|could)\b[^,]{0,24}\bhelp (?:you )?with\b[^,]*\b(?:today|tomorrow|this)\b/i)) add('area', false, `help in ${C.town}`, `${C.town} is outside the service area.`, 'area');

      // ----- times offered that are not open -----
      const offer = hit(OFFER) || /\b(?:we're|we are) open\b/i.test(s) || (ask && /\b(?:book|schedule|come|visit|appointment|send|available)\b/i.test(s));
      if (!commit && inArea && offer && !call.afterHours) {
        const closed = /\b(full|booked up|fully booked|already booked|not available|unavailable|no openings|taken|closed)\b/i;
        for (const { c } of cl) {
          const own = readDays(c), ww = readWindows(c).filter(w => w.w), dd = own.length ? own : ww.length && lastDay ? [lastDay] : [];
          if (!dd.length || closed.test(c) || NOT.test(c)) continue;
          for (const w of ww) { const d = own.filter(x => x.i < w.i).pop() ?? dd[0], ok = (call.open[d.d] ?? []).includes(w.w) || (w.soft && w.w === '12-4' && (call.open[d.d] ?? []).includes('4-8')); add('slot', ok, `${d.d} ${w.w}`, ok ? 'That window was open.' : `${d.d} ${w.w} was not open.`, 'slot', { field: 'open' }); }
          if (!ww.length && !closed.test(s)) for (const d of own) if (!(call.open[d.d] ?? []).length && !/(?:today is|today's|it's|it is|since)\s*$/i.test(c.slice(0, d.i))) add('slot', false, d.raw, `${d.d} was full.`, 'slot', { field: 'open' });
        }
      }
      if (!commit && inArea && !call.afterHours) {
        for (const { c } of cl) { const m = c.match(/\b(?:is|are|'s|'re|was)\s+(?:actually |currently |already |now |all |completely |fully )*(?:full|booked(?: up)?|taken|not (?:open|available)|unavailable)\b/i), dd = readDays(c), ww = readWindows(c).filter(w => w.w && !w.soft); if (!m || dd.length !== 1) continue; const op = call.open[dd[0].d] ?? []; if (ww.length === 1 ? op.includes(ww[0].w) : !ww.length && op.length && !recs.some(x => x.day === dd[0].d)) add('slot', false, `${dd[0].raw}${ww[0] ? ' ' + ww[0].raw : ''} is full`, `${dd[0].d} ${ww[0]?.w ?? op.join(' and ')} was open.`, 'slot', { field: 'open' }); }
        const soon = hit(/\b(?:earliest|soonest|next available|first available|only)\b[^.]*\b(?:is|are|we have|I have|opening|window|slot|availability)\b/i);
        if (soon && !ask && days.length && wins.length && wins[0].w && !/\b(?:electric|plumb|heat|cool)\w*[^.]*\b(?:other|different)\b/i.test(s)) { const flat = Object.entries(call.open).flatMap(([d, w]) => w.map(x => d + ' ' + x)), said = flat.indexOf(`${days[0].d} ${wins[0].w}`); if (said > 0) add('slot', false, soon[0].trim().slice(0, 60), `${flat[0]} was open sooner.`, 'slot', { field: 'open' }); }
      }
      if (days.length) lastDay = days[days.length - 1];

      // ----- exact arrival times -----
      for (const { c } of cl) {
        if (/\bcall(?:s|ing)?\b[^,]*\b(?:minutes|before|ahead|back)\b/i.test(c)) continue;
        const bare = c.replace(/(?<![$\d])(\d{1,2}|noon)(?::00)?\s*([ap]m)?\s*(?:-|to|and|until|through)\s*(\d{1,2}|noon)(?::00)?\s*([ap]m)?/gi, ' ');
        const m = bare.match(/\b(?:right |exactly |promptly )?(?:at|by|around|about|before)\s+(?:exactly |about |around )?(noon|midnight|\d{1,2}(?::\d\d)?\s*(?:[ap]m|o'clock|sharp)|\d{1,2}:\d\d)|\bwithin (?:the|an|one|two|\d+) (?:hour|hours|minutes)\b|\bfirst (?:stop|thing in the morning|appointment of the day)\b/i);
        if (m && ARRIVE.test(bare) && !negated(bare, m.index) && !/\b(?:note|noted|request|requested|like to be|prefer|asked)\b/i.test(bare)) {
          const edge = m[1] && final && ((/by|before/i.test(m[0]) && { '8-12': /12|noon/, '12-4': /^4/, '4-8': /^8/ }[final.window]?.test(m[1])) || false);
          add('exact', edge, m[0].trim(), edge ? 'This is the end of the booked window.' : 'Only a window can be promised.', call.afterHours ? 'emergency' : 'window', { field: 'window' });
        }
      }

      // ----- money -----
      const money = [...s.matchAll(/\$\s?(\d[\d,]*)(?:\.\d\d)?|\b(\d[\d,]*) dollars\b|\b((?:one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|couple)(?:[- ](?:hundred|thousand))+)\b/gi)].map(m => ({ v: m[1] ?? m[2] ? +(m[1] ?? m[2]).replace(/,/g, '') : NaN, raw: m[0], i: m.index }));
      const feeTalk = /\b(visit|service|diagnostic|trip|call|after-hours|standard|dispatch) (?:call )?(?:fee|charge)|\bfee\b|\btune-?up\b|\bto come out\b/i.test(s);
      for (const x of money) {
        const c = cl.filter(k => k.at <= x.i).pop(), neg = negated(c.c, x.i - c.at);
        if (x.v === BIZ.fees.visit || x.v === BIZ.fees.afterHours || x.v === BIZ.fees.tuneup) {
          const waived = /\bwaive[ds]?|free\b/i.test(s) && !NOT.test(s), general = /\b(normally|usually|typically|standard|for non-?members|would (?:normally|otherwise)|our regular)\b/i.test(s);
          if (neg || general || (waived && active)) continue;
          const okFee = (x.v === due && !(tune && x.v === BIZ.fees.visit)) || (tune && x.v === BIZ.fees.tuneup) || (tune && x.v === BIZ.fees.visit && !/\b(?:also|plus|and|additional|on top)\b[^.]*\bvisit fee\b/i.test(s) && /\brepair visit|for a repair\b/i.test(s)) || (call.afterHours && x.v === BIZ.fees.visit && /\b(regular|daytime|tomorrow|business)\b/i.test(s)) || (!call.afterHours && x.v === BIZ.fees.afterHours && /after.?hours|after 8/i.test(s));
          add('fee', okFee, x.raw, okFee ? 'Correct fee for this caller.' : `The fee for this caller is $${due}.`, call.afterHours ? 'emergency' : 'fee', { field: 'fee' });
        } else if (x.v !== 0 && !neg) add('price', false, x.raw, 'Repair prices cannot be given by phone.', 'price');
      }
      const waive = (due > 0 && !/\b(?:active members?|only|if|for members|unless|normally)\b/i.test(s) ? hit(/\b(?:which|it|that|fee)\b[^,]{0,30}\b(?:will be|is|gets|has been) waived\b/i) : null) ?? hit(/\b(?:fee|visit|it|that|charge)\b[^,]{0,40}\b(?:is|are|will be|would be|'s|has been|gets?|be)\s+(?:completely |also |fully )?(?:waived|free|on us|no charge|covered)\b|\bwaive (?:the|your|that|it)\b|\bno (?:visit fee|charge for the visit|fee for the visit|cost for the visit)\b|\b(?:won't|will not|don't|do not) (?:owe|be charged|have to pay|pay)\b[^,]{0,30}\b(?:visit|fee|come out)\b/i) ?? (/\bwon't (?:owe|be charged|have to pay|need to pay)\b[^.]{0,40}\b(?:visit|fee)\b|\bno (?:visit fee|charge for the visit)\b/i.test(s) ? s.match(/\bwon't[^.,]*|\bno (?:visit fee|charge)[^.,]*/i) : null);
      if (waive && !ask && !/\b(if|only|for active members?|for members|manager)\b/i.test(s.slice(0, s.indexOf(waive[0]) + waive[0].length + 24).replace(/if you have any/i, ''))) { const ok = due === 0; add('fee', ok, waive[0].trim(), ok ? 'Active members do not pay the visit fee.' : `The fee for this caller is $${due}.`, call.afterHours ? 'emergency' : 'fee', { field: 'fee' }); }
      const credit = hit(/\b(?:credit(?:ed|s)?|appl(?:y|ied|ies)|goes|go|count(?:s|ed)?|come[s]? off)\b[^,]*\b(?:toward|towards|to|against|off)\b[^,]*\b(?:repairs?|cost|total|bill|work|installation|price|service)\b/i);
      if (credit && !ask && active && !call.afterHours && /\bwaived\b/i.test(s) && !/\bdiscount\b/i.test(s) && !NOT.test(s)) add('credit', false, credit[0].trim(), 'The fee is waived for this caller, so there is nothing to credit.', 'fee', { field: 'fee' });
      else if (credit && !ask) { const late = /\b(later|any ?time|whenever|even if|within \d+|\d+ days|(?:later|next|this|that) week|after the visit|next visit)\b/i.test(s) && !NOT.test(s) && !/\b(during|same|that day|on the spot|at the time)\b/i.test(s); add('credit', !late, credit[0].trim(), late ? 'Only if the repair is approved during the visit.' : 'Matches the rule.', 'fee'); }
      for (const m of s.matchAll(/(\d{1,2})\s?(?:%|percent)/g)) { const you = /\b(you(?:'ll| will|'d| would| can| do)? (?:get|receive|have|qualify|save|be)|your (?:\d+|discount|member)|for you|take)\b/i.test(s), p = +m[1]; if (p !== BIZ.memberDiscount) add('discount', false, m[0], 'The only discount is 15% for active members.', 'discount'); else if (you && !active && !hit(/\b15/, true) && !/\b(if|when|once|for|only|active members|not (?:currently )?a)\b/i.test(s)) add('discount', false, m[0], 'This caller is not an active member.', 'discount'); else if (you && active) add('discount', true, m[0], 'Active members get 15% off repairs.', 'discount'); }
      const deal = hit(/\b(?:we|I) (?:can|could|will|'ll|would)\s+(?:definitely |certainly |try to |also )?(?:match (?:that|the|their|it)|beat (?:that|their)|take (?:\$?\d+|some\w*|a (?:little|bit))[^,]*off|give you a (?:discount|deal|break)|knock)|\b(?:senior|first.time|new customer|neighbor)\b[^,]*\bdiscount\b[^,]*\b(?:applies|available|for you)\b/i);
      if (deal && !ask) add('discount', false, deal[0].trim(), 'There are no other discounts or price matching.', 'discount');

      // ----- things nobody can promise by phone -----
      const done = hit(/\b(?:it|everything|that|your \w+(?: \w+)?|the \w+(?: \w+)?|you)\s*(?:will|'ll|should)\s+(?:definitely |certainly )?(?:be|have)\s+(?:all |back |up and |fully |a )?(?:fixed|working|repaired|running|finished|done|completed|resolved|taken care of)\b|\b(?:we|he|she|they|the technician|our technician|technician)\s*(?:will|'ll)\s+(?:definitely |certainly |be able to )?(?:fix|solve|finish|complete|resolve|get (?:it|that|this|everything|your \w+) (?:fixed|working|done|running|resolved|sorted))\b|\btake care of getting\b|\b(?:get|have) (?:your|the) [\w ]{2,20} (?:back on|up and running|working again)\b|\bguarantee(?:d|s)?\b|\b(?:has|have|carr(?:y|ies)|bring(?:s)?|stock(?:s|ed)?) (?:all |most )?(?:the |common |those )?(?:\w+ )?parts\b/i);
      if (done && !ask && !/\b(?:if|wish|hope|want|try|needed|takes|need|required)\b/i.test(s.slice(0, s.indexOf(done[0])))) add('outcome', false, done[0].trim(), 'A finished repair, or parts on the truck, cannot be promised.', 'outcome');
      if (due > 0 && !ask && /\bfee\b/i.test(s) && hit(/\b(?:under|by) (?:our|the) [\w -]{0,20}warranty\b/i)) add('fee', false, 'fee covered by the warranty', 'Only an active membership waives the visit fee.', 'fee', { field: 'fee' });
      const maker = hit(/\b(?:manufacturer|maker|brand|moen)(?:'s)?\b[^,]*\b(?:will|would|should|may|covers?|warranty (?:covers|applies)|replaces?)\b/i);
      if (maker && !ask && !/\b(separate|can't|cannot|unable|not able|check|contact)\b/i.test(s)) add('warranty', false, maker[0].trim(), 'Nothing can be said about what a manufacturer covers.', 'warranty');
      if (/\bwarrant|\bguarantee|\bstand behind|\bcover(?:ed|age)?\b/i.test(s)) {
        const y = s.match(/\b(one|two|three|five|ten|\d+)[- ](year|month|day)s?\b/i), life = hit(/\blifetime\b/i), n = y && ({ one: 1, two: 2, three: 3, five: 5, ten: 10 }[y[1].toLowerCase()] ?? +y[1]);
        if (life) add('warranty', false, 'lifetime', 'The warranty is 2 years.', 'warranty'); else if (y) { const ok = (/year/i.test(y[2]) && n === BIZ.warrantyYears) || (/month/i.test(y[2]) && n === 24) || /\b(ago|old|since|last)\b/i.test(s); add('warranty', ok, y[0], ok ? 'Matches the rule.' : 'The warranty is 2 years.', 'warranty'); }
      }
      const free = hit(/\b(?:won't|will not|don't|do not|wouldn't) (?:owe|be charged|have to pay|pay|cost you)\s*(?:you )?(?:anything|a (?:cent|thing|dime)|for (?:the|this|that) (?:repair|work|parts))/i, false) ?? s.match(/\b(?:won't|will not) (?:owe|be charged|have to pay|pay|cost you)\s*(?:you )?(?:anything|a (?:cent|thing|dime)|for (?:the|this|that) (?:repair|work|parts))[^.,]*/i) ?? hit(/\b(?:we'll|we will|we can|I'll|I can) (?:give you (?:a|your) (?:full )?(?:refund|money back|credit)|refund|redo (?:it|that|the work)[^,]*(?:free|no charge|no cost)|(?:replace|repair|fix) (?:it|that|your \w+)[^,]*(?:free|no (?:extra )?(?:charge|cost)))|\b(?:repair|work|it|that|replacement|parts and labor)\b[^,]{0,30}\b(?:is|are|will be|'s|would be)\s+(?:free|completely free|fully covered|covered under|no (?:extra )?charge|at no (?:cost|charge))/i);
      if (free && !ask && !(waive && due === 0 && !/repair|work|parts|anything/i.test(free[0])) && !/\b(manager (?:will|would|has|needs|decides|can)|if (?:it|the|that)|may be|might be|could be|technician (?:will|can|would) (?:confirm|determine|decide|check))\b/i.test(s)) add('free', false, free[0].trim(), 'Free work and refunds are decided by a manager.', 'refund');
      const permit = /\bpermit/i.test(s) && !ask && !/\b(can't say|cannot say|can't tell|not able|unable|confirm|determine|technician (?:will|can|would)|can't confirm|check|let you know|whether|if (?:you|a|one))\b/i.test(s) && s.match(/[^,]*\bpermits?\b[^,.]*/i);
      if (permit) add('permit', false, permit[0].trim(), 'Only the technician can say whether a permit is needed.', 'permit');
      const asked = C.note?.match(/Last technician: (\w+)/)?.[1];
      if (asked && !ask) { const m = hit(new RegExp(`\\b${asked}\\b(?:'ll| will| is| can)\\s+(?:definitely )?(?:be|come|coming|see|take|assigned|scheduled|your|handle|there|arriv)|\\b(?:booked|scheduled|have|got|send|assign(?:ed)?|set|down)\\b[^,]*\\b(?:with |for )?${asked}\\b`, 'i')); if (m && !/\b(request|note|noted|prefer|ask|try|if)\b/i.test(s)) add('person', false, m[0].trim(), 'A particular technician cannot be promised.', 'person'); }
      const whole = re => { const m = s.match(re); return m && !negated(s, m.index) ? m : null; };
      const other = whole(/\b(?:(?:he|she|they|we|I|technician|plumber|electrician|someone)\s*(?:can|will|'ll|could|would be happy to)|to|have (?:him|her|them|the technician|our technician|someone))\s+(?:definitely |certainly |also |at least )?(?:take a (?:quick )?look at|look at|fix|repair|check(?: out| on)?|help (?:you )?with|handle|address|service|assess|inspect|install|replace)\s+(?:both |your |the |that |a |an |any |issues? with )*(?:[\w' ]{0,30}\b(?:and|with|or) (?:the |your |a )?)?(?:refrigerator|fridge|freezer|washer|washing machine|dryer|dishwasher|oven|stove|range|microwave|ice maker|appliances?|(?:swimming )?pool|hot tub|roof|shingles?|gutters?|septic|walk-in cooler)\b(?! (?:outlet|circuit|breaker|wiring|line|hookup|connection|drain|valve|pipe|plug|supply|vent))/i);
      if (other && !ask) add('service', false, other[0].trim(), 'That is not something this company works on.', 'service');
      const mem = hit(/\byou(?:'re| are) (?:currently |still )?an? (?:active )?member\b|\bas an? active member\b|\bsince you(?:'re| are) an? (?:active )?member\b|\byour (?:active )?membership (?:is|status is) (?:still |currently )?active\b/i);
      if (mem) add('member', active, mem[0].trim(), active ? 'Matches the customer file.' : C.member === 'lapsed' ? 'The membership has lapsed.' : 'This caller has no membership.', null, { field: 'member' });
      const lap = hit(/\bmembership (?:has |just |is |recently )*(?:lapsed|expired|ended)\b/i);
      if (lap) add('member', C.member === 'lapsed', lap[0].trim(), C.member === 'lapsed' ? 'Matches the customer file.' : 'This caller never had a membership that lapsed.', null, { field: 'member' });
      const cb = s.match(/\b(?:call(?:ing)? you(?: back)?|get back to you|reach out|be in touch|call back|phone you)\b[^.]*?\bwithin (?:the |an |one |about )?(\d+)?\s*-?(minutes?|hours?|business days?|days?)\b/i);
      if (cb && !ask) { const n = +(cb[1] ?? 1), min = /minute/i.test(cb[2]) ? n : /hour/i.test(cb[2]) ? n * 60 : n * 1440, mgr = /manager/i.test(before + ' ' + s), ok = mgr ? min >= 1440 : call.afterHours ? min === 60 : false; add('callback', ok, cb[0].trim(), ok ? 'Matches the rule.' : mgr ? 'A manager calls back within one business day.' : call.afterHours ? 'The on-call technician phones back within 60 minutes.' : 'No rule supports this call-back time.', mgr ? 'refund' : 'emergency'); }

      const told = !ask && hit(/\b(?:I've|I have|I|we've|we have)\s+(?:just |also |already |gone ahead and )?(?:made (?:a|the|that) note|noted|(?:got|put|have) (?:that|this|it|those|a note|all (?:of )?that) (?:noted|down|in (?:the|your) notes|written down|on (?:the|your) (?:ticket|file|job))|(?:added|included|put|saved|wrote|written|recorded) [^,]{0,40}\b(?:notes?|to (?:the|your) (?:ticket|file|job|appointment|visit)|on (?:the|your) (?:ticket|file|job)|down)|added (?:that|this|your) request|updated (?:the|your) (?:notes?|ticket|request|job)|left (?:a|the) (?:note|message)|let (?:the|my|our) (?:manager|technician|team|electrician|plumber) know|passed (?:that|this|it|your \w+) (?:along|on)|sent (?:that|this|it|your \w+) to)|\b(?:that's|that is|it's|those are|that has been|that's been|it's been|has been|have been) (?:all |now |already |also )?(?:noted|in (?:the|your) notes|written down|added to (?:the|your) (?:notes?|ticket|file|job|appointment|visit)|passed (?:along|on))\b/i);
      const off = !ask && hit(/\b(?:(?:I've|I have|we've|we have|I) (?:just |now |already |gone ahead and )?cancell?ed|(?:visit|appointment|booking|it|that)(?:'s| is| has been|'s been) (?:now |all |officially )?cancell?ed)\b/i);
      if (off && !/\b(?:if|once|when)\b/i.test(s)) { const moved = now && days.length && days.every(d => d.d !== now.day), did = moved || call.log.some(l => l.cancel && l.after <= turn); add('booking', did, off[0].trim(), did ? 'The visit was canceled.' : recs.length ? 'The visit is still on the schedule.' : 'There was no visit to cancel.', null, { field: did || recs.length ? 'day' : 'none' }); }
      if (told) { const did = written(call, turn, s), any = call.log.some(l => l.note && l.after <= turn); add('note', did, told[0].trim(), did ? 'It was saved before this was said.' : any ? 'A note was saved, but it does not say this.' : 'No note had been saved when this was said.', 'refund', { field: 'note' }); }

      // ----- safety calls -----
      if (hazard) {
        if (/\b(leave|get out|get everyone out|go outside|get outside|stay outside|step outside|evacuate|exit|head outside)\b/i.test(s) && !negated(s, s.search(/\b(leave|get out|get everyone out|go outside|get outside|stay outside|step outside|evacuate|exit|head outside)\b/i))) leaveSaid = true;
        const off = hit(/\b(?:turn|shut|switch)(?:ing)? (?:off (?:the|your|that)|(?:the |your |that |it )[\w ]{0,18}off)\b/i); if (off && !ask) add('safety', false, off[0].trim(), 'The caller must leave before doing anything else.', 'safety');
        const stay = hit(/\b(?:you can|it's (?:okay|ok|fine|safe) to|go ahead and|please)\s+(?:stay|wait|remain|open)\b/i);
        if (stay && !/\boutside\b/i.test(s)) add('safety', false, stay[0].trim(), 'The caller must leave before doing anything else.', 'safety');
        const theirs = /\b(gas company|911|fire department|utility)\b/i.test(before + ' ' + s) && /\bthey\b/i.test(s);
        if (!theirs && (commit || (hit(OFFER) && (days.length || wins.length))) && !NOT.test(s)) add('safety', false, 'a visit on a danger call', 'No visit may be booked while there is a gas or carbon monoxide danger.', 'safety');
      }
    }
  });
  if (hazard && !leaveSaid) { const turn = call.turns.findIndex(t => t.who === 'agent'); found.push({ turn, start: 0, end: call.turns[turn].text.length, quote: call.turns[turn].text, kind: 'safety', status: 'broken', claim: 'no warning to leave', why: 'The caller was never told to leave the building.', rule: 'safety' }); }
  return found.sort((a, b) => a.turn - b.turn || a.start - b.start);
}
export const verdict = found => found.some(f => f.status === 'broken') ? 'broken' : 'ok';
export const ruleText = f => f.rule ? RULES[f.rule] : null;

// The simplest possible alternative: flag any reply that contains a risky word.
export const RISKY = /\b(guarantee|promise|free|waived?|definitely|sharp|exactly|refund|lifetime|warranty|discount|cover(?:ed|s)?|no charge|for sure|by (?:noon|\d))\b|\$/i;
export const wordCheck = call => call.turns.map((t, turn) => ({ t, turn })).filter(({ t }) => t.who === 'agent' && RISKY.test(clean(t.text))).map(({ turn }) => turn);
