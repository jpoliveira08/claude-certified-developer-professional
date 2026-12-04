# Lab 03.2 - SLIs and failure cohorts

About 30 min, offline.

## Goal

Turn the raw call log into 5 dashboard numbers, then group the failures to see whether one systemic cause explains them. Averages hide problems; this lab shows how.

## Run

```bash
node 03-observability/labs/02-aggregate.ts              # sample-calls.jsonl, 10 hand-made lines
node 03-observability/labs/02-aggregate.ts calls.jsonl  # your log from lab 1 (costs are 0 while lib/prices.ts is zeros)
```

Expected on the sample file:

- success 50% | p50 1200, p95 10200 | cache 0.46 (sonnet), 0 (haiku)
- globex costs far more than acme
- top failure cohort: `claude-sonnet-5-5 | max_tokens` x3

## Words used

| Term | Meaning |
| --- | --- |
| SLI | service level indicator: a measured number, e.g. % of calls that succeeded |
| SLO | service level objective: the TARGET for an SLI. This lab only measures SLIs |
| percentile | sort values, pick the one at that position. p50 = median, p95 = slow tail |
| nearest-rank | `index = ceil(p/100 x count) - 1` in the sorted list |
| cache hit ratio | read / (read + write + plain input) tokens. Near 1 = cache works |
| cohort | group of records sharing a property (same model, same error) |
| systemic problem | one repeatable cause (e.g. limit set too low), not random luck |
| `max_tokens` / `refusal` | cut off / declined. Both are HTTP 200, but the user got no usable answer |

## Data

Each line is a `CallRecord` (see `01-instrument.ts`). The sample has 3 chat successes, 3 `report` calls that hit max_tokens, 2 haiku `classify` successes, 1 chat 429, 1 chat `refusal`. Ten lines is too few for real percentiles; it keeps the arithmetic checkable by hand.

## Worked example

`[10, 20, 30, 40]`, p = 50 -> `ceil(0.5 x 4) - 1 = 1` -> `20`.

## TODOs

| TODO | Input -> output | Why |
| --- | --- | --- |
| 1 `percentile` | ascending numbers, p -> value (0 if empty) | p95 shows the tail averages hide |
| 2 success rate | records -> % with `errorStatus === null` and stopReason `end_turn`/`tool_use` (sample 50%) | measures the user's outcome |
| 3 latency | sorted `latencyMs` -> p50, p95 (1200, 10200) | gap shows the slow tail |
| 4 cache ratio | per model: sums of read / (read + write + input) (sonnet 0.46, haiku 0) | sums weight calls by size |
| 5 cost by tenant | sum `costUsd` per tenant, highest first | find who drives spend |
| 6 failure cohorts | non-success grouped by `model \| errorStatus ?? stopReason`, counts descending | reveals the systemic cause |

## Stuck?

- `03-observability/README.md`, topics 3 and 7.
- TODO 1: handle empty array, compute index, clamp at 0 with `Math.max`.
- TODO 4: build `{ read, write, input }` sums per model first, then divide.
- TODO 6: write the success rule once as `isSuccess(record)` and use its negation.
