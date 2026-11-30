# Domain 4 · Answers (open AFTER you've tried the lab)

---

## 01 · Who broke it

### Goal in one sentence
Given a saved trace of a wrong answer, decide which stage broke first (tool, data, harness or model) so you fix the right thing.

### What the TODO does and why
- **`diagnose(trace)`** runs four checks in a fixed order and returns the first culprit that has evidence.
  - Order = cheapest, most explicit evidence first.
  - Why order matters: checks overlap. Trace B has an empty `upstream` (because the tool failed), so the "data" test would also match B. The tool error is the earlier, more specific cause, so it goes first.
- Result feeds the checks at the bottom, and in real life decides which team/code you open first.

### Solution

```ts
function diagnose(t: Trace): Culprit {
  if (t.tools.some((x) => !x.ok)) return 'tool';             // explicit error evidence: strongest signal, check first
  if (!t.upstream.includes(t.goldFact)) return 'data';        // the fact never arrived (not indexed, not produced)
  if (!t.contextSeen.includes(t.goldFact)) return 'harness';  // it arrived, but your code lost it before the model
  return 'model';                                             // the model saw the fact and still got it wrong
}
```

### Walkthrough
- **A** (`goldFact` "30 days"):
  - no tool failed, and `upstream` is "Shipping takes 3-5 business days. Returns require a receipt." with no "30 days" → **data**.
  - The policy page was never in the index, so no later stage could have used it.
- **B** (`goldFact` "$49"):
  - `tools` has `get_price` with `ok: false` (timeout) → **tool**, found by the first check.
  - If the data check had come first, B would be mislabelled **data** (its `upstream` is empty).
- **C** (`goldFact` "contract expires 2027-03-01"):
  - no tool failure; `upstream` DOES contain the fact, so not data.
  - `contextSeen` is "...[first 200 chars only]" without it → **harness** (the orchestrator cut the report).
- **D** (`goldFact` "30 days"):
  - no tool failure; both `upstream` and `contextSeen` contain "30 days".
  - The model saw the fact and answered "3 days" → **model**.
- Starter state: `diagnose` returns `'model'` for everything, so only D passes (3 FAIL, 1 PASS). That is expected.

### Model answers to the reflection questions
1. **First action per ticket**:
   - **A (data)**: fix ingestion/indexing, i.e. add the policy page to the index.
   - **B (tool)**: add timeout + retry, and make the agent say "I couldn't fetch the price" instead of improvising.
   - **C (harness)**: stop truncating (raise the limit or summarize properly), and never cut silently.
   - **D (model)**: add the case to the eval suite, then try a clearer prompt or another model and re-run the evals.
2. **What would a prompt rewrite have fixed?**
   - Only ticket **D**, the only one where the model saw the fact.
   - On A it can't invent a missing policy; on B it can't make the tool answer; on C it can't un-cut the text.
   - Cost: time spent on the wrong stage, a user who stays unhappy, and a risk of regressions in cases that worked.
3. **Why log `contextSeen`?**
   - Your harness changes the inputs (truncates, reformats, drops messages) before the model sees them.
   - Without `contextSeen`, ticket C looks identical to a model failure: the right fact was upstream, the answer was wrong.

### Common mistakes
- Putting the `data` check before the `tool` check (B becomes "data").
- Blaming the model by default. Only blame the model when what it *received* was correct and complete.
- Remember the lab's simplification: `includes(goldFact)` is an exact-text match. Real facts get paraphrased, so real checks are fuzzier.

**Exam takeaway:** isolate the origin among data, tools, harness, model before changing the model or prompt; always inspect what the model actually received.

---

## 02 · Flaky failure rate

### Goal in one sentence
Show that "1 failure in 20" proves nothing, by measuring failure **rates** with their uncertainty over enough runs to tell old from new.

### What each TODO does and why
- **TODO 1 `measure`**: runs the fake agent `n` times, counts failures, returns `rate = failures / n` and `stderr = sqrt(rate × (1 − rate) / n)`.
  - `stderr` is how much the rate could be off by luck. More runs → smaller stderr.
- **TODO 2 `significant`**: true when the gap between two rates is bigger than 3 combined standard errors.
  - "Combined" = `sqrt(a.stderr² + b.stderr²)`. If the gap is that big, luck is a very unlikely explanation.
- Chain: `runOnce` × n → `{rate, stderr}` per config → `significant(old, new)`.

### Solution

```ts
function measure(config: Config, n: number, seed: number): Measure {
  const rand = rng(seed);
  let failures = 0;
  for (let i = 0; i < n; i++) if (runOnce(config, rand)) failures++; // runOnce returns true when the run FAILED
  const rate = failures / n;
  return { rate, stderr: Math.sqrt((rate * (1 - rate)) / n) };
}
const significant = (a: Measure, b: Measure) =>
  Math.abs(a.rate - b.rate) > 3 * Math.sqrt(a.stderr ** 2 + b.stderr ** 2);
```

### Walkthrough with the real numbers (the seeds are fixed, so you get exactly these)
- **n = 20**:
  - old: 1 failure → rate 0.05, stderr 0.0487. new: 1 failure → rate 0.05, stderr 0.0487.
  - Gap = 0. Cutoff = 3 × sqrt(0.0487² + 0.0487²) = 0.207. 0 is not bigger → **not significant**.
  - Both configs look the same, even though new really fails 8% and old 1%. Twenty runs hide the problem.
- **n = 500**:
  - old: 5 failures → rate 0.01, stderr 0.0044. new: 46 failures → rate 0.092, stderr 0.0129.
  - Gap = 0.082. Cutoff = 3 × sqrt(0.0044² + 0.0129²) = 0.041. 0.082 > 0.041 → **significant**.
- Why: the rates stayed in the same ballpark; what changed is that more runs shrank the uncertainty (the cutoff fell from 0.207 to 0.041).
- Starter state: `measure` returns rate 0, so only the "n=500 is clearly real" check fails.

### Model answers to the reflection questions
1. **How many runs?**
   - Hundreds. With the true rates (1% vs 8%) the cutoff formula needs about 150 runs per config; the lab uses 500 to be safe.
   - What sets the number: the size of the gap and how rare the failures are. For 1% vs 3%, it is about 880 runs; for 1% vs 2%, about 2,650.
   - Smaller gap or rarer failures → more runs.
2. **In production**:
   - **Traffic split / A/B**: send a share of live traffic to each version and compare failure rates. The "many runs" come from real users.
   - **Canary**: send a small share (e.g. 5%) to the new version first and watch its rate before widening.
   - **Replay saved inputs** offline against both versions, many times.
3. **Hold constant**:
   - The **same inputs** (or the same distribution of inputs) and the **same model version**, and everything else (prompt aside from the change under test, tools, settings).
   - Only ONE thing may differ, otherwise you can't say what caused the change.

### Common mistakes
- Creating a new `rng` inside the loop (all runs identical) instead of using the one made at the top of `measure`.
- Forgetting `Math.abs` in `significant`.
- Concluding from one seed. The seed makes the lab repeatable; real runs have no seed.

**Exam takeaway:** non-deterministic failures → replay many times and compare failure rates with uncertainty. Never conclude from one run.

---

## 03 · Incident timeline

### Goal in one sentence
Find when the incident began, which change is the prime suspect, what to do right now, and what alert would have caught it.

### What each TODO does and why
- **TODO 3 `alertThreshold`**: `mean + 3 × standard deviation` of the normal (pre-13:00) error rates. It is the "unusual" line. Computed first because TODO 1 uses it.
- **TODO 1 `incidentStart`**: first point above the threshold that is also followed by another above-threshold point (two in a row so a single blip is ignored). Returns its time, or −1.
- **TODO 2 `suspectChange`**: of the changes made at or before the start, the most recent one. It decides the printed mitigation.
- Chain: baseline → threshold → start → suspect → mitigation.

### Solution

```ts
const incidentStart = (s, th) => {
  for (let i = 0; i < s.length - 1; i++) if (s[i].rate > th && s[i + 1].rate > th) return s[i].at;
  return -1; // no sustained jump found
};
const suspectChange = (cs, start) => cs.filter((c) => c.at <= start).sort((a, b) => b.at - a.at)[0]; // newest first
function alertThreshold(base: number[]) {
  const mean = base.reduce((s, x) => s + x, 0) / base.length;
  const sd = Math.sqrt(base.reduce((s, x) => s + (x - mean) ** 2, 0) / base.length); // average squared distance, then root
  return mean + 3 * sd;
}
```
(In the `.ts` file, add types and `!`/`?.` as TypeScript requires.)

### Walkthrough with the real numbers
- Baseline = the 12 points from 12:00 to 12:55. Rates range from 0.0082 to 0.0111.
  - mean = 0.00943, sd = 0.00097 → threshold = 0.00943 + 3 × 0.00097 = **0.0123** (1.23%).
- Series:
  - 13:00 → 0.0109 and 13:05 → 0.0099: below the threshold.
  - 13:10 → 0.0812 and 13:15 → 0.0815: both above → incident start = **13:10**.
- Suspect: changes at or before 13:10 are 09:10 prompt, 11:40 SDK, 13:05 model alias. The most recent is **13:05 "model alias moved to a new model version"**. The 14:20 dashboard change is after the start, so it is excluded.
- Printed mitigation: "Pin the previous model version (roll back the alias), then investigate with evals." That is mitigate first, diagnose after.
- Starter state: threshold 1, start −1, suspect undefined, so 3 checks fail.

### Model answers to the postmortem lines
- **Regression eval**:
  - A saved set of real inputs (including ones that produced malformed output) with expected results, run automatically on every model or prompt change.
  - Pass bar example: the malformed-output rate on the set must stay below an agreed limit.
- **Alert timing**:
  - The first point above 0.0123 is 13:10, so a single-point alert fires **5 minutes after** the 13:05 change.
  - If the alert needs two points in a row (like TODO 1), it confirms at 13:15, 10 minutes after.
  - Either way: minutes, instead of a long time with users affected.
- **Process**:
  - Pin an exact model version instead of an alias that moves by itself.
  - Migrate deliberately: run the regression eval, then staged rollout (small share of traffic first) with the alert watching.
- Postmortem is **blameless**: it asks what in the system let this happen, not who pressed the button.

### Common mistakes
- Using one point above the threshold as the start (a blip would start an incident); the two-in-a-row rule is there for that.
- Forgetting `startMinute` filtering (picking the newest change of the day, the 14:20 dashboard change).
- Treating "suspect" as proof. It is the first thing to roll back and then confirm (e.g. replay as in Lab 2).

**Exam takeaway:** triage (what changed?) → mitigate → communicate → blameless postmortem → regression eval + alert + fix. A short window with a baseline-derived threshold catches incidents that a 24-hour average hides (8% for 30 minutes moves a 24-hour average only from 1% to about 1.15%).
