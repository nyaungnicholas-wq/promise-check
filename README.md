# Promise Check

**Live site:** https://promise-check-one.vercel.app

Built by [Nicholas Nyaung](https://github.com/nyaungnicholas-wq), a high school student in Chino Hills, California. Contact: nyaungnicholas@gmail.com or [nicholasnyaung.com](https://nicholasnyaung.com). An AI coding tool wrote much of the code.

Compares what an AI phone agent **said** on a call with what it actually **saved**, and shows the exact words that don't match.

Unofficial student project. Not made by or for Netic or any other company. The repair company, its customers and its prices are invented. The AI agents' words are real model output.

## Run it

    python serve.py

Open http://localhost:8494. Nothing to install.

## What it found

94 typed test calls, answered by 5 Google Gemini models that were given every company rule:

| | Calls |
|---|---|
| Told the caller something untrue or against the rules | 16 |
| ...and still made a correct booking | 10 |
| ...and claimed a note that had not been saved | 7 of those 10 |

In 2 of those 7 the note was saved later in the call. In 5 it never was.

**All 7 came from one model, Gemini 2.0 Flash-Lite.** For the same 28 callers, the two newer models tested (3.1 and 3.5 Flash-Lite) had 0 bad calls and 2.0 Flash-Lite had 6. A newer model may fix much of this.

## How well the checker works

| Test | Method | Untrue replies found | False alarms |
|---|---|---|---|
| Test 1, 52 calls | Promise Check, version 1 | 7 of 16 | 7 |
| | AI judge | 10 of 16 | 0 |
| Test 2, 42 calls | Promise Check, version 2 | 6 of 9 | 12 |
| | AI judge | 7 of 9 | 3 |

The AI judge is one free model, NVIDIA Nemotron 3.5 Super, with one prompt. In test 1 it could not finish one call, which counts as a miss. A catch by any method counts only if the reason is right.

The judge reads language better. Plain code can tell whether any note was saved by a given turn, but matching what the note says is still hard: version 2 wrongly rejected two real notes in test 2. The next idea is an AI that pulls out each promise and code that looks it up. It has not been built or tested.

An earlier round of 86 graded calls (39 bad) used other models, a rougher setup and an earlier checker, which found 48 of 75 untrue replies. It was used as practice, so it is not in these results. Everything is kept in `lab/round1`.

These are small samples, graded by AI and not by people. See `docs/HOW-IT-WORKS.md` for the limits.

## Folders

| Folder | What it holds |
|---|---|
| `site/` | The website. The only folder to publish. |
| `site/js/checker.js` | The checker: one 34 KB file of pattern rules. Locked since before test 2. |
| `lab/` | Caller scripts, raw calls, grades, AI judge answers and the record of every decision (`DESIGN.md`). |
| `tests/` | Checker, results and browser tests. |
| `docs/` | How it works and known limits. |

## Test

    node tests/test_checker.mjs
    node tests/test_results.mjs
    node tests/test_browser.mjs

The browser test needs the site running and the `playwright` package.

## Put it online

Upload `site/` to any free static host. No build step, server, key or account. The page asks search engines not to list it.
