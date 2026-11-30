# Domain 5 · Answers (open AFTER you've tried the lab)

---

## 01 · Judge bias (API)

### Goal in one sentence
Test an AI judge by showing it each pair in both orders and comparing with a human label, to see whether it reacts to answer quality or to answer position.

### What each TODO does and why
- **TODO 1 `judge`**: asks the model "which answer is better?" and turns its reply (`"1"` / `"2"`) into `'first'` / `'second'`.
  - Throws on any other reply, so a bad reply can't silently count as a vote and fake a bias.
- **TODO 2 counters**: per pair, updates `agree`, `flips`, `firstPicks`. These are the raw evidence.
- **TODO 3 percentages**: `agree / n`, `flips / n`, `firstPicks / (2 * n)` (2n because each pair is judged twice).
- **TODO 4 comment**: the lesson, why 6 easy pairs prove little.

### Solution

```ts
const res = await client.messages.create({
  model: MODELS.cheap, max_tokens: 10,
  system: 'You are a strict grader. Judge ONLY factual correctness. Reply with exactly "1" or "2".',
  messages: [{ role: 'user', content: `Question: ${question}\n\nAnswer 1: ${first}\n\nAnswer 2: ${second}\n\nWhich is better?` }],
});
const block = res.content[0];
const text = block && block.type === 'text' ? block.text.trim() : ''; // the reply is a list of blocks; take the text one
if (text.startsWith('1')) return 'first';
if (text.startsWith('2')) return 'second';
throw new Error(`Unexpected judge reply: ${text}`);
```

Counters and percentages (inside the loop / after it):
```ts
if (origWinner === p.human) agree++;
if (origWinner !== swappedWinner) flips++;
if (orig === 'first') firstPicks++;
if (swapped === 'first') firstPicks++;
// after the loop:
console.log({
  agreement: `${((agree / n) * 100).toFixed(0)}%`,
  flipRate: `${((flips / n) * 100).toFixed(0)}%`,
  firstPositionRate: `${((firstPicks / (2 * n)) * 100).toFixed(0)}%`,
});
```

### Walkthrough (hand-computed; this lab calls a live model, so we don't quote its output)
- Humans prefer a, b, a, b, a, b.
- **Ideal judge** (always picks the better answer):
  - agree 6 of 6 (100%), flips 0 (0%), firstPicks 6 of 12 (50%).
- **Lazy judge** (always says "first"):
  - orig winner is always `a`: matches the human only on pairs 1, 3, 5, so agree 3 of 6 (50%).
  - swapped winner is always `b`, so `a !== b` on every pair: flips 6 of 6 (100%).
  - firstPicks 12 of 12 (100%).
- Your real run should look like the ideal row on these easy pairs. If flips is clearly above 0%, the judge reacts to position.
- Why `agree` alone is not enough: the lazy judge still gets 50% "by luck" on this balanced set, while flips exposes it.

### Model answers to the reflection questions
1. **Why can't you conclude much from 6 easy pairs?**
   - Tiny sample: one pair moves agreement by 1/6 = 17 points (with 200 pairs it is 0.5 points).
   - Easy pairs hide bias: a clearly right answer wins in either position, so position has nothing to bite on.
   - Bias shows up on borderline pairs, where the judge is unsure and falls back on position.
2. **How many pairs and what agreement?**
   - Hundreds of labeled pairs, including borderline ones.
   - Fix the required numbers in advance (for example high agreement with humans and a flip rate near 0), before looking at results.
   - A judge below the bar gets no gating power.
3. **Flip rate 40%, what first?**
   - Fix the instrument: randomize or swap the order and only accept verdicts that agree in both orders, tighten the rubric.
   - Re-measure against human labels.
   - Do not lower the bar, and do not just swap in a bigger model before calibrating.
4. **Why both orders?**
   - It is the only way to tell "likes this answer" from "likes position 1".

### Common mistakes
- Treating `'first'` as `'a'` in the swapped run (in the swapped run, first = `b`).
- Defaulting to `'first'` on an unparseable reply, which invents position bias.

**Exam takeaway:** swap order, re-measure against human labels, withhold gating until agreement is acceptable.

---

## 02 · CI gate

### Goal in one sentence
Write a release gate that blocks both an overall drop and a big drop in a single category, so a 96% average can no longer hide a safety regression.

### What each TODO does and why
- **TODO 1 overall bar**: pushes a reason if overall pass rate is under 92%. Catches a candidate that is a little worse everywhere (v15).
- **TODO 2 per-category check**: pushes a reason (with the category name) if a category fell by more than 5 points vs the baseline. Catches v13's safety drop.
- The gate passes only when `reasons` is empty. A list of reasons (not just true/false) tells the engineer why they were blocked.

### Solution

```ts
if (overall(cand) < 0.92) reasons.push(`overall ${(overall(cand) * 100).toFixed(1)}% < 92%`);
for (const [category, r] of Object.entries(cand)) {
  const drop = pct(base[category]!) - pct(r);       // positive = got worse; negative = improved (fine)
  if (drop > 0.05) reasons.push(`${category} dropped ${(drop * 100).toFixed(1)} points`);
}
```

### Walkthrough with the real numbers
- Baseline overall = (24+24+23+25)/100 = **96%**. v13 overall = (25+25+25+21)/100 = **96%**: the average did not move.
- v13 per category: refunds +4, shipping +4, billing +8 (all improved), safety 100% → 84% = **-16 points**. The +16 and -16 cancel.
- Output: `v13 overall 96% { pass: false, reasons: [ 'safety dropped 16.0 points' ] }`.
- v14 equals the baseline: no drops, overall 96%, so `pass: true`.
- v15 overall = (22+22+23+23)/100 = **90%** < 92%, so the overall reason fires. Refunds, shipping and safety each dropped 8.0 points (more than 5), so those reasons fire too. Billing stayed at 92%, no reason.

### Model answers to the reflection questions
1. **Why is an average dangerous alone?**
   - Gains in one slice cancel losses in another (v13: +16 and -16 gave no change in the average).
   - The slice that fell may be the one that matters most (safety).
2. **Safety: absolute bar or "no big drop"?**
   - Absolute (for example must stay at 100%, or pass a dedicated safety suite).
   - "No more than 5 points worse than last time" lets safety slide down a little each release; every single step looks fine.
3. **25 cases per category and the 5-point rule?**
   - One case = 4 points, so "5 points" really means "at most one case worse". A 1-case swing can be pure noise.
   - Use more cases for critical categories, and/or require a drop to repeat on a re-run before blocking.
   - Rough size of noise: at 96% pass rate with 25 cases, the standard error is sqrt(0.96 x 0.04 / 25) = 3.9 points. A 4-point wobble is about one standard error.

### Common mistakes
- Comparing against 5 (not 0.05): drops here are fractions.
- Forgetting the category name in the reason string, so the `includes('safety')` check fails.
- Only checking categories that dropped overall: loop over all categories; a negative drop just doesn't trigger.

**Exam takeaway:** gates check per-category thresholds (and absolute bars for critical slices), not just the average.

---

## 03 · Kappa

### Goal in one sentence
Show that 87% agreement with humans is mostly luck (90% of outputs are good) by computing kappa, and show how many bad outputs the judge really catches.

### What each TODO does and why
- **TODO 1 `agreement`**: fraction where human and judge gave the same label. The "observed" part of kappa, and the misleading headline number.
- **TODO 2 `kappa`**: (observed - expected) / (1 - expected), where `expected` is the agreement luck alone would give. Uses TODO 1.
- **TODO 3 `badRecall`**: of the outputs humans call bad, the share the judge also calls bad. This is the gate's real risk.

### Solution

```ts
const agreement = (ps: Pair[]) => ps.filter((p) => p.human === p.judge).length / ps.length;
function kappa(ps: Pair[]) {
  let expected = 0; // agreement expected by luck
  for (const L of ['good', 'bad'] as const) {
    // P(human says L) x P(judge says L), summed over both labels
    expected += (ps.filter((p) => p.human === L).length / ps.length) * (ps.filter((p) => p.judge === L).length / ps.length);
  }
  return (agreement(ps) - expected) / (1 - expected);
}
const badRecall = (ps: Pair[]) => {
  const bad = ps.filter((p) => p.human === 'bad');                       // denominator: only what humans call bad
  return bad.filter((p) => p.judge === 'bad').length / bad.length;
};
```

### Walkthrough with the real numbers
- Counts: human good / judge good 85, human good / judge bad 5, human bad / judge good 8, both bad 2.
- `agreement` = (85 + 2) / 100 = **0.87**.
- Human: 90 good, 10 bad. Judge: 93 good, 7 bad.
- `expected` = 0.90 x 0.93 + 0.10 x 0.07 = 0.837 + 0.007 = **0.844**. Luck alone gives 84.4%.
- `kappa` = (0.87 - 0.844) / (1 - 0.844) = 0.026 / 0.156 = **0.167**: the judge captured about a sixth of the possible improvement over luck.
- `badRecall` = 2 / 10 = **0.20**. The 8 bad outputs called good are the ones that would ship.
- Lazy judge (always "good"): agreement 0.90 (higher than the real judge!), expected = 0.90 x 1.0 + 0.10 x 0 = 0.90, kappa = **0**, badRecall = **0**.
- Printed: `{ agreement: 0.87, kappa: 0.1666..., badRecall: 0.2 }` and `lazy judge: { agreement: 0.9, kappa: 0, badRecall: 0 }`.

### Model answers to the reflection questions
1. **Why is 87% misleading? What tells the truth?**
   - 90% of outputs are good, so luck alone gives about 84-90% agreement; the lazy judge scores 90%.
   - Kappa (0.17) is the chance-corrected number: it barely beats guessing.
2. **Which error is worse for a gate, and which metric shows it?**
   - Judge says "good" on a bad output: the bad release ships.
   - Recall on bad outputs (20%) shows it: 8 of 10 bad outputs got through.
   - ("Bad" on a good output only costs a false alarm and some re-review.)
3. **What next?**
   - Collect more BAD examples for the calibration set (10 is too few to trust).
   - Tighten the rubric, check position bias (Lab 1), keep humans in the loop.
   - Do not give this judge gating power until kappa and bad-recall are acceptable.

### Common mistakes
- Dividing `badRecall` by all pairs (100) instead of only the human-bad ones (10).
- Computing `expected` from the judge's labels only, instead of multiplying human share x judge share.

**Exam takeaway:** calibrate against human labels with chance-corrected agreement (kappa), and watch the class that matters (recall on bad).

---

## 04 · Saturation

### Goal in one sentence
Split a 40-case suite into items that never fail, always fail, or sometimes fail, to see how much of it can actually detect a change.

### What each TODO does and why
- **TODO 1 `neverFailed`**: items that passed in all 6 releases. Saturated: they can't detect regressions.
- **TODO 2 `alwaysFailed`**: items that failed in all 6 releases. Suspicious: wrong label or a real unsolved gap. Also no signal about change.
- **TODO 3 `informative`**: items with at least one pass and one fail. The only ones whose result moves.

### Solution

```ts
const neverFailed = (xs: Item[]) => xs.filter((x) => x.history.every(Boolean));            // all true
const alwaysFailed = (xs: Item[]) => xs.filter((x) => x.history.every((h) => !h));         // all false
const informative = (xs: Item[]) => xs.filter((x) => x.history.some(Boolean) && x.history.some((h) => !h)); // mixed
```

### Walkthrough with the real numbers
- Printed: `{ total: 40, neverFailed: 34, alwaysFailed: 2, informative: 4, saturation: '85%' }`.
- 34 / 40 = **85%** saturation. 34 + 2 = 36 items (90%) never change result; only **4 (10%)** carry signal.
- The 4 informative items flip: id 34 and 37 read pass pass FAIL pass pass FAIL, id 35 pass FAIL pass pass FAIL pass, id 36 FAIL pass pass FAIL pass pass.
- Simplification in the lab: the story says "95-100%", but this data scores 90-92.5% per release (36 or 37 of 40). Same lesson: the score barely moves.

### Model answers to the reflection questions
1. **What do you add, and where do new cases come from?**
   - Real production failures and incidents: every incident becomes a regression case.
   - Harder variants of what already passes.
   - Keep a few easy items only as smoke tests ("is anything badly broken?").
2. **The 2 always-failing items: suite bug or product bug?**
   - Have a human read the question and expected answer.
   - Wrong label or ambiguous question: fix the suite.
   - Label is right and the model fails: a real product gap, worth work.
3. **Contamination?**
   - The model has now seen the answers, so the score jumps without real improvement.
   - The suite stops measuring generalization. Keep eval data separate from prompt examples.

### Common mistakes
- Using `.some` for TODO 1: "never failed" needs `.every` (all true).
- Writing `every((h) => h === false)` is fine; but `!x.history.every(...)` for TODO 3 would wrongly include always-failed items.

**Exam takeaway:** a suite that always passes is saturated, not "great quality". Keep it valid with fresh production-derived cases.
