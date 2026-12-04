# Lab 05·3: "The judge agrees with humans 87% of the time." Should it gate releases?

~20 min, offline.

## Big picture

- An AI judge marks outputs "good" or "bad"; the team wants it to block bad releases.
- It matched humans on 87 of 100 outputs. But 90 of the 100 were good, so a lazy "always good" judge matches 90.
- So 87% says almost nothing. You need a number that subtracts luck (**kappa**) and one for what hurts a gate (**recall on bad**).
- Question: **is the judge good at spotting bad outputs, or just agreeing by chance?**

## Key terms

| Term | Meaning |
| --- | --- |
| agreement (raw) | Fraction of outputs where human and judge gave the same label. |
| chance agreement | Agreement two raters reach by luck, given how often each says good or bad. |
| class balance | How common each label is. 90% good / 10% bad is imbalanced. |
| Cohen's kappa | Agreement above chance: 0 = luck, 1 = perfect. Rough guide: <0.2 weak, 0.4-0.6 moderate, 0.6-0.8 good, >0.8 very good. Teams often want about 0.6+ to gate. |
| recall on bad | Of outputs humans call bad, the share the judge also calls bad. |
| false negative | Judge says good, human says bad: a bad output ships. |
| lazy judge | Says "good" every time. Baseline to beat. |

## Data

`pairs` is 100 `{ human, judge }` rows built from a confusion table (do not edit):

| | judge good | judge bad | total |
| --- | --- | --- | --- |
| human good | 85 | 5 | 90 |
| human bad | 8 | 2 | 10 |
| total | 93 | 7 | 100 |

The 8 are the dangerous ones. Real calibration sets usually over-sample bad examples.

## Worked example

10 outputs, humans 8 good / 2 bad, judge 8 good / 2 bad, agreeing on 8.

- observed = 8/10 = 0.80
- expected = 0.8 x 0.8 + 0.2 x 0.2 = 0.68
- kappa = (0.80 - 0.68) / (1 - 0.68) = 0.375

This lab's data: observed 0.87, expected = 0.90 x 0.93 + 0.10 x 0.07 = 0.844, kappa = 0.026 / 0.156 = about 0.167, recall on bad = 2/10 = 0.20.
The lazy judge: observed 0.90, expected 0.90, kappa 0.

## Your TODOs

```
TODO 1 agreement() -> TODO 2 kappa()        TODO 3 badRecall() stands alone
```

| TODO | Input -> output | Why |
| --- | --- | --- |
| 1 `agreement` | pairs -> fraction with `human === judge` | The "observed" half of kappa, and the misleading number. |
| 2 `kappa` | pairs -> (observed - expected) / (1 - expected) | Removes luck. For each label multiply P(human) by P(judge), sum them. Reuse `agreement`. |
| 3 `badRecall` | pairs -> among `human === 'bad'`, fraction with `judge === 'bad'` | The gate's real risk: bad outputs caught. |

## Done when

- All 4 checks print PASS.
- Roughly:
  - `{ agreement: 0.87, kappa: 0.1666..., badRecall: 0.2 }`
  - `lazy judge: { agreement: 0.9, kappa: 0, badRecall: 0 }`
- You answered the reflection questions.

## Stuck?

- Open `05-evaluation/README.md`, topic 4 "LLM-as-judge", and [Cohen's kappa](https://en.wikipedia.org/wiki/Cohen%27s_kappa).
- TODO 1: filter where `human === judge`, divide by the length.
- TODO 2: loop over `['good', 'bad']`; two filters give pHuman and pJudge.
- TODO 3: filter to human bad first, then count judge bad among those.

Run:

```bash
node 05-evaluation/labs/03-kappa.ts
```
