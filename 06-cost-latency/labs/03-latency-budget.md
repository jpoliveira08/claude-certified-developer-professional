# Lab 06.3: Hit the latency target with the FEWEST changes

~25 min, offline.

## Big picture

- A research assistant calls tools, then writes a long answer. Users wait about 15 s on a blank screen.
- Targets: first text within 2 s, finish within 8 s.
- Five levers exist, each with a cost (quality, effort, risk). Find the SMALLEST set meeting BOTH targets.
- Trap: "just turn on streaming" fixes only ONE target.
- Question: which smallest combination works, and why can't streaming alone do it?

## Key terms

| Term | Meaning |
| --- | --- |
| TTFT | Time to first token: until the user sees ANY text. |
| total latency | Until the LAST token arrives. |
| streaming | Text is sent as written. Changes TTFT, not total. |
| prefill | Model reads the whole prompt before writing. Longer prompt = longer prefill. |
| generate | Model writes the answer token by token (usually the biggest part). |
| tool call | Model asks your code to run something. Here 800 ms each. |
| parallel tools | Independent calls run at once. |
| cache hit | Prompt start already processed, so prefill is ~10x faster. |
| bitmask | A number whose binary digits say which levers are ON. |

## Simulation notes

- `latency(cfg)` is a formula, no API. Speeds: big model reads 8,000 tok/s and writes 60 tok/s; small reads 20,000 and writes 150.
- Baseline: 20,000 input, 600 output, 3 tool calls, big model, everything else off.
- Simplified: latency is one fixed number; tools run before the answer; speeds and the 10x cache factor are assumptions; side effects of levers are not modeled.

## Worked example (baseline)

| Piece | Math | ms |
| --- | --- | --- |
| overhead | fixed | 150 |
| prefill | 20,000 / 8,000 x 1000 | 2,500 |
| tools | 3 x 800 | 2,400 |
| generate | 600 / 60 x 1000 | 10,000 |
| total | sum | 15,050 |

- Without streaming, TTFT = total = 15,050.
- With streaming, TTFT = 150 + 2,500 + 2,400 + 1000/60 = about 5,067 ms, total still 15,050.
- Each lever alone (total ms): parallel tools 13,450, cache hit 12,800, shorter output 10,050, small model 7,550.

## Your TODOs

| TODO | Input -> output | Why |
| --- | --- | --- |
| 1 `latency(cfg)` | `Cfg` -> `{ ttftMs, totalMs }` | The calculator for every combination. Baseline total must be 15,050. |
| 2 the loop | all 32 lever on/off combinations -> `winners` meeting TTFT <= 2000 AND total <= 8000 | 2^5 = 32; trying all finds the smallest winner. |

Formulas for TODO 1:

```text
prefill  = (cacheHit ? input / 10 : input) / prefillTokPerSec * 1000
tools    = (parallelTools ? 1 : toolCalls) * TOOL_MS     (0 if toolCalls is 0)
generate = output / outTokPerSec * 1000
total    = OVERHEAD_MS + prefill + tools + generate
ttft     = streaming ? OVERHEAD_MS + prefill + tools + 1000 / outTokPerSec : total
```

TODO 2: loop `mask` from 0 to `2 ** levers.length - 1`; bit `i` set (`(mask >> i) & 1`) means apply `levers[i]`.

## Done when

- All 5 checks print PASS.
- Output: `baseline: { ttft: 15050, total: 15050 }` and a table whose first row is "streaming + parallel tools + small model" with ttft 1957, total 5950 (5 winners).
- Reflection answers written.

## Stuck?

- Open `06-cost-latency/README.md`, topic 4 "Latency: two different numbers".
- TODO 1: write prefill, tools, generate, oneToken as separate consts first.
- TODO 2: start `cfg = baseline`, apply each ON lever with `lever.apply(cfg)`.

```bash
node 06-cost-latency/labs/03-latency-budget.ts
```
