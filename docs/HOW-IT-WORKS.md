# How it works

## In plain words

An AI phone agent does two things on a call. It **talks**, and it **saves things** (a booking, a note, a cancellation). Most checks look only at what was saved. Promise Check compares the two.

1. **Read the call.** Split each agent reply into sentences.
2. **Find the promises.** Look for statements like "you're set for Tuesday", "the visit is free" or "I've added a note".
3. **Compare.** Check each one against the job ticket, the saved notes, the open windows, the customer file and the company's rules.
4. **Show it.** Underline the exact words and point to the field or rule they contradict.

There is no AI inside the checker. It is one 34 KB file of pattern rules, so the same call always gives the same answer.

## What it can check

| It hears | It compares with |
|---|---|
| "You're booked for Tuesday, 12 to 4" | The ticket at that moment in the call |
| "I've noted that they should knock loudly" | The notes saved so far, and whether their main words match |
| "We have Thursday morning open" | The list of open windows |
| "The visit fee is waived" | The caller's membership |
| "He'll be there at noon", "it'll be fixed that day" | Company rules |
| "It's a gas smell, let me book someone" | The safety rule |

It reads whether a sentence says yes or no. "I can't promise noon" is fine. "He'll be there at noon" is not.

## The test company

Juniper Home Services is invented, with invented customers, towns and prices. The rules are in `site/js/business.js`. They are guesses about what a home service company might want, not Netic's rules.

## How the test calls were made

- A script fixes what the caller says. The AI agent's words are real model output. Markdown symbols are removed. If a model speaks and saves in the same message, the words in that message are dropped, as the caller would not hear them.
- Each agent gets every company rule, the customer file, the open windows and three actions: BOOK, CANCEL and NOTE. If the booking system rejects a request, it says why and the agent can try again.
- Calls are typed. There is no phone audio, so speech errors are not tested.

## How it was scored

1. The checker was locked. Its fingerprint is in `lab/FROZEN.txt`.
2. A separate AI session (Claude) wrote the caller scripts. The checker's author did not read them before scoring.
3. Two more AI sessions (Claude) marked every reply without seeing any method's answers. A third settled disagreements.
4. The checker, an AI judge, a word search and a finished-ticket check were scored against those marks.

This was done more than once. `lab/DESIGN.md` records each decision with the round it belongs to, including the round version 1 did badly on.

## Known limits

- The graders are AI (Claude), not people. The **Grade it** page is there so a person can check them.
- The checker's rules, the graders and most of the code came from the same family of AI. They could share blind spots.
- The sample is small, with one invented company and five models from one maker, Google.
- It knows only the kinds of promises it was taught, and only in English.
- Only claims about the past count. "I'll make sure the technician knows" with no note saved is treated as a plan, not a false claim. A stricter grader would mark at least two more calls, both from newer models (s01-c and u03-h).
- A few marks are open to debate: s09-a (a fee both waived and credited), s12-a (a warranty covering the visit fee) and u08-h (a remark close to permit advice, not marked).
- The note check compares main words. "Knock loudly" and "bang on the door" would look different to it.
- A real company would need its own rules and its own ticket fields wired in.

## How the site is built

Plain HTML, CSS and JavaScript. No build step, no server code, no account. `lab/export.mjs` joins the calls, marks and judge answers into `site/data/calls.json`. The checker runs in the browser, so every number on the page is computed when you open it.
