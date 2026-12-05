# Lab 04.2: "It failed once" proves nothing, measure a failure RATE (~20 min, offline)

Run: `node 04-debugging-incidents/labs/02-flaky-failure-rate.ts`

## Big picture

- You changed a prompt (NEW config). Teammate 1 ran NEW 20 times, saw 1 failure: "revert!". Teammate 2 ran OLD 20 times, saw 0: "old is perfect!".
- Claude is non-deterministic: the same input can fail on one run and pass on the next.
- Fix: replay the same inputs many times, count failures, compare failure RATES with their uncertainty.
- Question answered: is the old vs new difference real or luck, and how many runs did we need?

## Words used

| Term | Meaning |
| --- | --- |
| failure rate | failures / runs (5 in 500 -> 0.01) |
| n | Number of runs; bigger n, more trustworthy rate |
| seed | Makes the fake random generator repeat, so output is stable |
| stderr | How far off the rate could be by luck: `sqrt(rate * (1 - rate) / n)` |
| significant | Difference too big to blame on luck |
| 3 combined stderrs | Cutoff used here; a common convention, not a law |
| replay | Run the same saved inputs again and again |

## The simulation

- `runOnce(config, rand)` fakes one run, returns `true` on FAILURE. Hidden truth: old fails 1%, new fails 8%.
- Each config runs at n = 20 and n = 500, seeds 1 (old) and 2 (new).
- With these seeds BOTH show exactly 1 failure in 20 runs: 20 runs hide the problem.
- Simplified: runs are independent and identical in kind. Real failures cluster and inputs vary.

## Worked example (not the lab's data)

Old: 2 failures in 100. New: 6 in 100.

- old: rate 0.02, stderr = sqrt(0.02 * 0.98 / 100) = 0.014
- new: rate 0.06, stderr = sqrt(0.06 * 0.94 / 100) = 0.0237
- gap = 0.04, cutoff = 3 * sqrt(0.014^2 + 0.0237^2) = 0.0827
- 0.04 < 0.0827 -> not significant.

Same rates with 1000 runs each: cutoff about 0.026, so 0.04 is significant. More runs shrink uncertainty.

## How to decide: real or luck?

1. Get each rate: `failures / n`.
2. Get each stderr: `sqrt(rate * (1 - rate) / n)`.
3. Combine them: `combined = sqrt(seA^2 + seB^2)`.
4. Cutoff = `3 * combined`.
5. Gap = `|rateA - rateB|`.
6. If gap > cutoff, the difference is real. If not, you can't tell it apart from luck.

There is no fixed percentage: the cutoff is recomputed from your own data each time. "Not significant" means "not proven different," not "proven the same."

## Your TODOs

Chain: `runOnce x n` -> TODO 1 -> `{ rate, stderr }` -> TODO 2 -> real difference?

| TODO | Input -> output | Why |
| --- | --- | --- |
| 1 `measure(config, n, seed)` | config, runs, seed -> `{ rate, stderr }` | A rate plus uncertainty compares configs fairly |
| 2 `significant(a, b)` | two Measures -> boolean | `abs(a.rate - b.rate) > 3 * sqrt(a.stderr^2 + b.stderr^2)`; the "luck or real?" test |

## Done when

- All 4 checks print PASS.
- A correct run prints:

```
n=20  : old rate 0.05, new rate 0.05, significant: false
n=500 : old rate 0.01 (5 failures), new rate 0.092 (46 failures), significant: true
```

- The starter prints rate 0 everywhere and 1 FAIL.

## Stuck?

Open `04-debugging-incidents/README.md`, topic 2 "Non-deterministic and multi-step failures".

1. TODO 1: a `for` loop with a `failures` counter.
2. TODO 1: rate = failures / n, then the stderr formula with `Math.sqrt`.
3. TODO 2: compute the cutoff on its own line, then compare the gap.
