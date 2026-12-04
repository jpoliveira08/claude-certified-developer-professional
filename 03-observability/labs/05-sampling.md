# Lab 03.5 - You can't store every trace. Which ones do you keep?

About 15 min, offline.

## Big picture

- The agent produces 10,000 traces per hour (a trace = full story of one request). Storing all costs too much, so you sample.
- Random 1% keeps only ~1% of the failures too: you discard what you need.
- Better: sample by VALUE. Keep every error, every slow trace, a small slice of healthy ones.
- Trap: the kept set is no longer a fair picture, so statistics from it are wrong.
- Question answered: how do you keep interesting traces AND avoid fooling yourself with the numbers?

## Words used

| Term | Meaning |
| --- | --- |
| trace | record of one request (id, error, latency) |
| sampling | deciding which traces to store |
| uniform sample | every trace has the same chance of being kept |
| slow trace | `latencyMs > 8000` (this lab's pick; real systems derive it from the latency SLO) |
| bias | kept set differs systematically from real traffic |
| representative | kept set mirrors reality. Ours is NOT, on purpose |
| weighting | counting a kept trace as several: keeping 2% of healthy means each stands for 1 / 0.02 = 50 |
| metric | counter updated for EVERY request (cheap), unlike a stored trace |
| `r` | function returning a number in 0..1; `r() < 0.02` is true ~2% of the time |

## The data (seeded, same every run)

- 10,000 fake traces: ~1% errors, ~2% slow (8000-12000 ms), the rest 500-3500 ms.
- `keepRand = rng(99)` drives the 2% coin flips. Do not change seeds.
- Error and slowness are independent here; real traces also carry tenant, tool names, prompt version.

## Worked example

100 errors, 200 slow, 9,700 healthy. Keep 100 + 200 + 2% x 9,700 (194) = ~494.

- Kept error rate `100 / 494` ~ 20% vs real 1%.
- Weighted (healthy count 50 each): `100 / (100 + 200 + 194 x 50) = 1%`.

## TODO

| TODO | Input -> output | Why |
| --- | --- | --- |
| 1 `shouldKeep(trace, r)` | trace and random fn -> true if error or slow, else true when `r() < 0.02` | keep what you investigate plus a thin baseline; check error/slow FIRST |

Compare "true error rate" with "kept error rate" in the output; that gap is the trap (reflection Q1).

## Done when

- All 4 checks print PASS.
- About: total 10000, kept 476; true error rate 1.05%; kept error rate 22.06%.

## Stuck?

- `03-observability/README.md`, topic 7 "Trace analysis at scale".
- Hints: `if (error || slow) return true`, then `return r() < 0.02`. Use `r`, not `Math.random`.
- Run: `node 03-observability/labs/05-sampling.ts`
