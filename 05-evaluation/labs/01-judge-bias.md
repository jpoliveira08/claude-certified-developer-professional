# Lab 05·1: Is our AI judge trustworthy?

~30 min, needs an API key.

## Big picture

- You keep changing a chatbot prompt and must decide "is the new version better?".
- Another AI model (the **judge**) grades answers because reading thousands yourself is too slow.
- A judge is a measuring instrument, like a kitchen scale. If it reads 200 g too heavy, every decision is wrong.
- Two cheap tests: does it agree with a human, and does it pick the same answer when the order is swapped?
- Question: **is the judge reacting to answer quality, or to answer position (first vs second)?**

## Key terms

| Term | Meaning |
| --- | --- |
| LLM-as-judge | An AI model grading other outputs. Cheap, but has biases. |
| pairwise judge | Sees a question plus two answers and says which is better. |
| human label | The `human` field (`'a'` or `'b'`), assumed correct. |
| position bias | Favoring "Answer 1" or "Answer 2" because of where it sits. |
| orig / swapped | Same pair shown twice. orig = (a, b), swapped = (b, a). |
| agree | Pairs where the judge's winner (original order) equals the human pick. |
| flip | The winning answer changes when the order is swapped. A quality-only judge never flips. |
| firstPicks | Of the 2 x N verdicts, how many said "first". Fair judge: about half. |

## Data and simulation

- `pairs`: 6 questions, each with answers `a`, `b` and `human` (the better one).
- Correct answer is `a` in 3 pairs and `b` in 3, so "always pick first" cannot look good.
- `judge(question, first, second)` returns a position (`'first'` or `'second'`), not `'a'` or `'b'`. `main()` converts it.
- Simplifications: all 6 pairs are easy, human labels are trusted, and model replies vary run to run.

## Worked example

Humans prefer a, b, a, b, a, b.

| Judge | agree | flips | firstPicks |
| --- | --- | --- | --- |
| Ideal (picks the better answer in any position) | 6/6 = 100% | 0% | 6/12 = 50% |
| Lazy (always says "first") | 3/6 = 50% | 6/6 = 100% | 12/12 = 100% |

Rule: a trustworthy judge has a first-position rate near 50% and a flip rate near 0%.
Agreement alone is not enough: the lazy judge gets 50% "by luck" on a balanced set.

## Your TODOs

```
TODO 1 judge() -> TODO 2 counters -> TODO 3 percentages -> TODO 4 conclusion
```

| TODO | Input -> output | Why |
| --- | --- | --- |
| 1 `judge()` | question + two answers -> `'first'` or `'second'` | Everything needs a verdict. Strict parsing (throw on anything unexpected) avoids inventing votes. |
| 2 counters | origWinner / swappedWinner -> update `agree`, `flips`, `firstPicks` | Raw evidence for "quality or position?". |
| 3 percentages | counters -> agreement = agree/n, flip rate = flips/n, first rate = firstPicks/(2n) | Comparable across set sizes. 2n because each pair gives two verdicts. |
| 4 comment | words | Why 6 easy pairs prove little and what a real calibration set needs. |

## Done when

- `judge('2+2?', '4', '5')` returns `'first'`.
- The script runs (about 12 cheap calls) and prints your three percentages.
- A good judge here prints agreement near 100%, flip rate near 0%, first rate near 50%. A flip rate clearly above 0% means position bias.
- You answered the reflection questions at the bottom of the `.ts`.

## Stuck?

- Open `05-evaluation/README.md`, topic 4 "LLM-as-judge".
- TODO 1: the system prompt says "reply with exactly 1 or 2"; check `block.type === 'text'` before using `block.text`.
- TODO 2: three independent conditions; the third is two (one for orig, one for swapped).
- TODO 3: `(agree / n) * 100`, and `.toFixed(0)` to print "83%".
- Docs: [judge biases](https://arxiv.org/abs/2306.05685), [eval basics](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests)

Run:

```bash
node --env-file=.env 05-evaluation/labs/01-judge-bias.ts
```
