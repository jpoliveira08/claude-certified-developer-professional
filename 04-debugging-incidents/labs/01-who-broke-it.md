# Lab 04.1: Four wrong answers, four different culprits (~25 min, offline)

Run: `node 04-debugging-incidents/labs/01-who-broke-it.ts`

## Big picture

- You run an AI assistant. Four users complained: "the assistant gave a wrong answer".
- A mistake at ANY stage ends up as a wrong final answer:
  1. **Data**: retrieval or a worker agent finds the information (`upstream`).
  2. **Tools**: the assistant calls functions (`tools`).
  3. **Harness**: YOUR code around the model cuts, reformats and passes text on (`contextSeen`).
  4. **Model**: Claude reads what it got and writes the answer (`finalAnswer`).
- Fixing the wrong stage wastes time. Debug by finding where the problem STARTED, not where it became visible.
- Question answered: for each of the four tickets, which stage is the culprit?

## Words used

| Term | Meaning |
| --- | --- |
| trace | Saved record of one request: inputs, what each stage did, output |
| culprit | Stage where the problem started: `'tool' \| 'data' \| 'harness' \| 'model'` |
| harness | All code you wrote around the model (prompt building, truncation, history) |
| truncation | Cutting text short to save space |
| upstream | Text produced BEFORE the harness touched it |
| contextSeen | Exact text the model received AFTER the harness processed it |
| goldFact | Fact a correct answer needs (known-correct reference) |

## The data

Four hand-written traces, each with exactly one culprit:

| Trace | What happened | Culprit |
| --- | --- | --- |
| A | Policy page missing from the search index | data |
| B | Pricing tool timed out, model improvised a price | tool |
| C | Worker report cut to 200 chars before the model saw it | harness |
| D | Everything delivered; model misread "30 days" as "3 days" | model |

Simplifications:

- "Did the model see the fact?" uses `text.includes(goldFact)`. Real facts get paraphrased.
- Each trace has one culprit. Real incidents can have two (fix the earliest first).
- `goldFact` is free here. In real life a human or eval decides the right answer.

## Worked example (ticket E, not in the lab)

`goldFact = "free shipping over $50"`, `tools = []`, `upstream = "Free shipping over $50 applies."`, `contextSeen = "Free shipp"`.

- No tool failed, so not `tool`.
- The fact arrived upstream, so not `data`.
- The model never saw it, so `harness`.

The FIRST "yes" in this order is the culprit:

1. Did a tool report an error? -> `tool`
2. Was the fact missing from upstream? -> `data`
3. Was the fact lost before the model? -> `harness`
4. Otherwise -> `model`

Order matters: trace B has an empty upstream too, but the tool failure is the earlier cause.

## Your TODO

`diagnose(trace)`: one `Trace` -> `'tool' | 'data' | 'harness' | 'model'`.

- Why: "find the origin before you fix" as code, cheapest evidence first.
- Used by: the checks at the bottom (A, B, C, D vs expected).

## Done when

- 4 PASS lines (A -> data, B -> tool, C -> harness, D -> model) and "All checks passed".
- The starter prints 3 FAIL and 1 PASS (everything returns `'model'`).
- You answered the reflection questions at the bottom of the `.ts`.

## Stuck?

Open `04-debugging-incidents/README.md`, topic 1 "Find where the problem originates".

1. Write the four tests as four separate `if (...) return ...` blocks.
2. Try different orders. Which makes A, B, C, D all pass?
3. If a tool failed, is "data" also true? Then which must come first?
