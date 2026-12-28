# Promise Check

Compares what an AI phone agent **said** on a call with what it actually **saved**, and shows the exact words that don't match.

Unofficial student project. Not made by or for Netic or any other company. The repair company, its customers and its prices are invented. The AI agents' words are real model output.

## Run it

    python serve.py

Open http://localhost:8494. Nothing to install.

## What it found

94 typed test calls, answered by 5 real AI models that were given every company rule:

| | Calls |
|---|---|
| Told the caller something untrue or against the rules | 16 |
| ...and still made a correct booking | 10 |
| ...and claimed a note that had not been saved | 7 of those 10 |

In 2 of those 7 the note was saved later in the call. In 5 it never was.

**The two newest models made none of these mistakes in 28 calls.** The problem showed up in the three older ones.

## How well the checker works

| Test | Method | Untrue replies found | False alarms |
|---|---|---|---|
| Test 1, 52 calls | Promise Check, version 1 | 7 of 16 | 7 |
| | AI judge | 10 of 16 | 0 |
| Test 2, 42 calls | Promise Check, version 2 | 6 of 9 | 12 |
| | AI judge | 7 of 9 | 3 |

The AI judge reads language better. Fixed rules are better at one thing: proving whether a note or booking existed at that moment. The likely best design uses both, with an AI to find the promise and plain code to check the record. That design has not been built or tested.

These are small samples, graded by AI and not by people. See `docs/HOW-IT-WORKS.md` for the limits.

## Folders

| Folder | What it holds |
|---|---|
| `site/` | The website. The only folder to publish. |
| `site/js/checker.js` | The checker, about 215 lines. Locked since before test 2. |
| `lab/` | Caller scripts, raw calls, grades, AI judge answers and the record of every decision (`DESIGN.md`). |
| `tests/` | Checker, results and browser tests. |
| `docs/` | How it works, demo script, interview answers, message draft. |

## Test

    node tests/test_checker.mjs
    node tests/test_results.mjs
    node tests/test_browser.mjs

The browser test needs the site running and the `playwright` package.

## Put it online

Upload `site/` to any free static host. No build step, server, key or account. The page asks search engines not to list it.
