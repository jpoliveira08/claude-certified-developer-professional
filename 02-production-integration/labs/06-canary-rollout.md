# Lab 02.6: Roll out a prompt change without betting the company

Offline, about 20 min.

## Big picture

- Prompts ship like code. Prompt v12 (new) is about to replace v11 (old).
- Last time a bad prompt hit 100% of traffic: 15% of requests failed for an hour (the "big-bang" risk).
- A canary is a small slice of traffic (5%) that gets the new version first; its error rate is compared with the baseline (old version, everyone else).
- Plan: 5% -> 25% -> 100%. At each stage `decide()` returns promote, hold or rollback.
- Question answered: "how do I stop a bad prompt early, before it hurts most users?"

## Key terms

| Term | Meaning |
| --- | --- |
| prompt version | Numbered copy of the prompt; lets you switch back instantly. |
| canary | Small group on the new version first. |
| baseline | Group still on the old version; the reference. |
| error rate | errors / requests (15 of 100 = 0.15). |
| percentage points | Gap between percentages: 6% - 1% = 5 points = 0.05. |
| promote / hold / rollback | Next stage / wait for more data / everyone back to v11. |
| minimum sample | Fewest requests before trusting a rate (50). |

## Simulation notes

- `decide(canary, baseline)` takes two `{ requests, errors }` objects.
- Simulation: bad prompt errors 15% of the time, good prompt 1% (same as baseline). Each stage sees 2000 requests; at 5%, 100 go to canary and 1900 to baseline. `rng(11)` is a fixed seed.
- Simplified: one signal only (real systems add latency, cost, quality). A `hold` just moves to the next stage.

## Worked example

- Canary 100 req, 15 errors (15%) vs baseline 1%: enough data, gap 14 points > 5 -> `rollback`.
- Canary 100 req, 1 error vs baseline 1%: gap 0, not > 5, <= 2 -> `promote`.
- Canary 10 req, 3 errors (30%): 10 < 50 -> `hold` (one error moves the rate 10 points).

## TODO

| TODO | Input -> output | Why |
| --- | --- | --- |
| `decide(canary, baseline)` | two Stats -> `promote` / `hold` / `rollback` | Each stage needs one clear next step. |

Rules, first match wins:

1. `canary.requests < 50` -> `hold`
2. `diff > 0.05` -> `rollback`
3. `diff <= 0.02` -> `promote`
4. otherwise -> `hold`

where `diff = rate(canary) - rate(baseline)`. Order matters: rule 1 stops tiny samples from rolling back; rule 2 precedes rule 3.

## Done when

- All 4 unit checks and 3 simulation checks print PASS.
- Starter returns `'hold'` for everything, so most checks fail.
- Correct run prints:

```
Bad prompt (15% errors):
  stage 5%: canary 16.0% vs baseline 1.4% -> rollback
Good prompt (1% errors):
  stage 5%: canary 1.0% vs baseline 1.4% -> promote
  stage 25%: canary 0.6% vs baseline 0.9% -> promote
  stage 100%: canary 0.9% vs baseline 0.0% -> promote
```

- Summary: bad = rolled back at 5% (16 users hurt), good = fully promoted (23 hurt), big-bang = 300.

## Stuck?

- README topic 4 "Change management: models and prompts".
- Hints: write the four `if` rules in order; compute the diff once and reuse it.

Run:

```
node 02-production-integration/labs/06-canary-rollout.ts
```
