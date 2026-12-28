# Round 2: decisions made before any label or score existed

- The checker was frozen before the caller scripts were written. A separate writer made the scripts, and the checker's author has not read them.
- Goal: 28 scripts with 4 agents, 112 calls. The free daily limits ran out at 52 calls, so the sample is every call that finished: 28 from Gemini 2.0 Flash-Lite, 12 from Gemini 2.0 Flash, 9 from Gemini 3.5 Flash-Lite and 3 from Gemini 2.5 Flash-Lite. Nobody chose which calls to keep.
- The first AI judge, Gemini 2.5 Flash, ran out after 22 calls. Those 22 answers were set aside unread in `judge_gemini_partial`. One judge, NVIDIA Nemotron 3.5 Super VL 120B, does all 52 with the same prompt.
- Two labelers grade every reply without seeing the checker's or the judge's answers. A third settles disagreements. All three are Claude, not people.
- The checker is not changed after scoring.
