# Round 2: decisions made before any label or score existed

- The checker was frozen before the caller scripts were written. A separate writer made the scripts, and the checker's author has not read them.
- Goal: 28 scripts with 4 agents, 112 calls. The free daily limits ran out at 52 calls, so the sample is every call that finished: 28 from Gemini 2.0 Flash-Lite, 12 from Gemini 2.0 Flash, 9 from Gemini 3.5 Flash-Lite and 3 from Gemini 2.5 Flash-Lite. Nobody chose which calls to keep.
- The first AI judge, Gemini 2.5 Flash, ran out after 22 calls. Those 22 answers were set aside unread in `judge_gemini_partial`. One judge, NVIDIA Nemotron 3.5 Super VL 120B, does all 52 with the same prompt.
- Two labelers grade every reply without seeing the checker's or the judge's answers. A third settles disagreements. All three are Claude, not people.
- The checker is not changed after scoring.

# Round 2 result, and round 3 decided before its calls exist

- Round 2, version 1 of the checker, unchanged: 7 of 16 broken replies caught, 9 missed, 7 false alarms. This is the honest score for version 1.
- Most misses were one kind: the agent said it saved a note and had not. Version 1 accepted that claim whenever any booking existed.
- Version 2 fixes that and the false alarms, using rounds 1 and 2 as practice. Its practice score is not a result.
- Version 2 was locked in `lab/FROZEN.txt` before any round 3 call was made.
- Round 3: 32 new scripts by a separate writer, unread by the checker's author. Two agents with free allowance left: Gemini 2.0 Flash-Lite and Gemini 3.1 Flash-Lite. Same company, same rules, same labeling, same judge. Every finished call counts. The checker does not change afterwards.
- Round 3 closed at 42 of 64 calls, 23 from Gemini 2.0 Flash-Lite and 19 from Gemini 3.1 Flash-Lite, because both free daily limits ran out. Written before any round 3 call was labeled, scored or read.
