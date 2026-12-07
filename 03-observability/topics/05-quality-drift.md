# Topic 5 · Quality drift

Module: [03 Observability](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Drift** means quality changes silently over time. Typical causes are a new model version, a prompt edit, or a data change. Nothing crashes, so a falling score is often the only sign.
- Detect it with a **fixed eval**: the same test cases, run again on a regular schedule against **sampled production traffic** (a random subset of real requests). The same cases each time make the scores comparable.
- Compare each run's score with the **baseline**: the score you recorded when quality was known to be good.
- Watch especially after model updates.

## In the barbershop
- Look at [evals/run.ts](../../barbershop/evals/run.ts): run the same fixed cases before and after a prompt change, and compare the pass rates with your baseline run.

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
