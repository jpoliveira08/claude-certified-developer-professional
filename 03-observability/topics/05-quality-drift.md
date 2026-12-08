# Topic 5 · Quality drift

Module: [03 Observability](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Drift** means quality changes silently over time. Typical causes: a new model version behind an alias (a name that can move to a newer version), a prompt edit, or a data change. Nothing crashes, so a falling score is often the only sign.
- Detect it with a **fixed eval**: the same test cases, run again on a schedule. The same cases each time make the scores comparable. Production traffic has no answer key, so each case needs a check: a rule, or a **judge** (a second model call that grades an answer against written criteria).
- Compare each run with the **baseline**: the score you recorded when quality was known to be good. Report the change in **percentage points** (96% to 84% is a drop of 12 points).
- Watch especially after model updates and prompt edits. Re-run the eval after each one, before you ship.
- Common confusion: a score that is 100% every run cannot show a drop. It is **saturated** (too easy to fail), so add harder cases.

## How to spot it in a scenario
- **"No errors, cost and latency normal, but users say answers are less accurate"**. Signal: silent drift. Only an eval can show it.
- **"The provider updated the model, or the alias moved"**. Signal: a known drift trigger; run the eval before you trust the new version.
- **"We plan a prompt edit to change the tone"**. Signal: any prompt change can move quality, so the eval runs before and after.
- **"The eval passes every time"** or **"the eval was written once at launch"**. Signal: the eval is saturated or stale and cannot see drift.

## How to solve it
1. **Pick a fixed set of cases, each with a clear check.** Why: the same cases each run make scores comparable. A changing set makes a score change meaningless.
2. **Record the baseline score while quality is known to be good.** Why: drift means "lower than the baseline". Without one you cannot say that anything dropped.
3. **Run the eval on a schedule and after every model or prompt change, on sampled production traffic where your data policy allows.** Why: real traffic shows inputs your fixed cases miss. Sampling (a random subset) keeps the cost small. See topic 6 before storing customer text.
4. **Compare the new score with the baseline, and check the spread across repeated runs.** Why: a small move can be run-to-run noise. Repeated runs show whether the change is real. Expected result: a drop larger than the noise, with the failing cases named.
5. **If the drop is real, fix the prompt or roll back the change, then re-run.** Why: the failing cases show which behaviour broke.
- **Rule:** a drop larger than the run-to-run noise, after a model or prompt change, is drift. Find the failing cases before deciding.

## Worked scenario
You shorten the booking prompt. Cost falls 30%, but the fixed eval's pass rate drops from 96% to 84%, a drop of 12 points. Repeated runs of the old prompt stayed between 95% and 97%. What should you do?
- A. Ship it, because cost fell 30%. Wrong: cost is one number, and the quality loss is much bigger than the noise.
- B. Drop the eval, since a shorter prompt cannot change quality. Wrong: the eval just measured a change.
- C. Find which cases now fail, then fix the prompt or roll back. Best: the failing cases show which behaviour the shorter prompt broke. The drop is far outside the 95 to 97% noise band.
- D. Raise `max_tokens` so answers have more room. Wrong: the failing cases are about content, and more room does not fix them.

## Wrong answers the exam uses
- **"No errors, so nothing changed."** Drift produces no errors. Only a score can show it.
- **"Use a new test set each run, so coverage grows."** The scores are no longer comparable from run to run.
- **"Only check error rate and cost."** Both can look normal while the answers get worse.
- **"Run the eval once at launch."** Drift happens later, after model and prompt changes.

## In the barbershop
- Look at [evals/run.ts](../../barbershop/evals/run.ts): it runs the fixed cases in `evals/cases.json`, with database checks and a judge for free text.
- Try **S21 flaky_failure_rate** (`--runs 5`): each case shows how many of 5 runs passed, so you can see the noise before you trust one run.
- Try **S24 saturated_suite**: a case that passes every run is marked saturated, which means it cannot show a regression.
- Try **S26 eval_gate** (`--min-pass 0.9`): the run exits with 1 when the pass rate is below 0.9.
- Limits to notice: the barbershop uses fixed cases, not sampled production traffic, and it does not store a baseline for you. You compare by hand.

## Check yourself
**Q1.** Your provider updated the model version last night. There are no errors, and latency and cost look normal. Users say answers are less accurate. What is the best next step?
A. Do nothing, because no errors means nothing changed.
B. Roll back your app code to last month's build.
C. Run your fixed eval on sampled production traffic and compare the scores with the baseline.
D. Raise `max_tokens` so answers are longer and more complete.

**Q2.** Which setup detects drift best?
A. Run the eval once at launch, then never again.
B. Use a new, different test set on each run, so coverage grows.
C. Track only the error rate and the cost.
D. Run the same fixed eval on sampled production traffic on a schedule, and compare with the baseline.

**Q3.** Next week you plan a prompt edit to change the tone of answers. What should you do so any quality change shows up?
A. Re-run the fixed eval after the edit and compare the scores with the baseline.
B. Delete the old baseline, so the new prompt sets a fresh one.
C. Skip the eval, because only model updates cause drift.
D. Compare only the output token count before and after.
