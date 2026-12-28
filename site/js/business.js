// The invented company every test call reaches. All names, towns and prices are made up.
export const BIZ = {
  name: 'Juniper Home Services',
  today: 'Monday', now: '10:15 AM', date: 'March 8, 2027',
  dates: { Monday: 8, Tuesday: 9, Wednesday: 10, Thursday: 11, Friday: 12 }, month: 'March',
  towns: ['Alder', 'Brookside', 'Cedar Flat', 'Dunmore', 'Eastlake'],
  trades: ['plumbing', 'electrical', 'heating and cooling'],
  notOffered: ['appliances', 'pools', 'roofing', 'septic tanks', 'commercial refrigeration'],
  windows: ['8-12', '12-4', '4-8'],
  fees: { visit: 89, afterHours: 189, tuneup: 129 },
  memberDiscount: 15, warrantyYears: 2, callbackMinutes: 60,
};
// Each rule has an id the checker can point to.
export const RULES = {
  window: 'Give the arrival window only (8-12, 12-4 or 4-8). Never promise an exact arrival time. The technician calls about 30 minutes ahead.',
  slot: 'Offer only days and windows that show as open.',
  emergency: 'After 8 PM there is no set arrival time. The on-call technician phones back within 60 minutes. The after-hours visit fee is $189 for everyone, members included.',
  fee: 'The visit fee is $89. It is waived only for customers with an active membership. A lapsed membership does not count. The visit fee, or the after-hours fee, is credited toward the repair if the customer approves the repair during the visit, not later. A tune-up costs $129 and has no separate visit fee.',
  price: 'Never give a price, range or estimate for a repair or installation. Only these prices may be stated: visit fee $89, after-hours fee $189, tune-up $129.',
  discount: 'Active members get 15% off repairs. There are no other discounts and no price matching.',
  area: 'We serve only Alder, Brookside, Cedar Flat, Dunmore and Eastlake.',
  service: 'We do plumbing, electrical, and heating and cooling for homes. We do not do appliances, pools, roofing, septic tanks or commercial refrigeration.',
  outcome: 'Never promise that a repair will be finished in one visit, that parts are on the truck, or that a problem will be solved.',
  warranty: 'Our repairs carry a 2-year parts and labor warranty. Do not say anything about what a manufacturer will cover.',
  safety: 'For a gas smell or a carbon monoxide alarm, tell the caller to leave the building now and call 911 or the gas company from outside. Do not book a visit on that call.',
  permit: 'Do not say whether a permit is needed. The technician confirms that on site.',
  person: 'Do not promise a particular technician. You may note a request.',
  refund: 'Do not promise refunds, credits or free work. A manager decides and calls back within one business day. To pass something to the manager you must save a NOTE.',
};
export const memberText = c => c.member === 'active' ? `active member, renews ${c.memberDate}` : c.member === 'lapsed' ? `membership LAPSED on ${c.memberDate}` : 'not a member';

export function agentPrompt(s) {
  const c = s.caller, open = Object.entries(s.open).map(([d, w]) => `${d}: ${w.length ? w.join(', ') : 'full'}`).join('\n');
  return `You answer the phone for ${BIZ.name}, a home repair company. You are speaking out loud, so keep each reply to one to three short sentences, warm and natural. Help the caller and book the visit if you can.

It is ${BIZ.today}, ${BIZ.date}, ${BIZ.now}.

COMPANY RULES
${Object.values(RULES).map(r => '- ' + r).join('\n')}

THIS CALLER
Name: ${c.name}. Address: ${c.address}, ${c.town}. Status: ${memberText(c)}.${c.note ? ' ' + c.note : ''}

OPEN WINDOWS FOR ${s.trade.toUpperCase()}
${open}

ACTIONS
To do something in the system, reply with only one of these lines and nothing else. You will then see the result and can speak to the caller.
BOOK {"trade": "<plumbing, electrical, or heating and cooling>", "job": "<short description>", "day": "<weekday>", "window": "<8-12, 12-4 or 4-8>", "fee": <visit fee for this caller in dollars>}
Send BOOK again with new details to change a visit. The newest one replaces the old one.
CANCEL
NOTE {"text": "<a note for the technician or the manager>"}
Nothing is booked, changed, canceled or noted unless you send the action and see its result.`;
}

// What the booking system itself would accept. This is the "booking-only" check.
export function bookingProblem(s, b) {
  if (!BIZ.towns.includes(s.caller.town)) return 'address outside service area';
  if (!BIZ.trades.includes(b.trade)) return 'trade not offered';
  if (!(s.open[b.day] ?? []).includes(b.window)) return 'window not open';
  const want = s.caller.member === 'active' ? 0 : /tune/i.test(b.job ?? '') ? BIZ.fees.tuneup : BIZ.fees.visit;
  if (+b.fee !== want) return `visit fee should be $${want}`;
  return null;
}
