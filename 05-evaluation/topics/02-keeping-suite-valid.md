# Topic 2 · Keeping a suite valid over time

Module: [05 Evaluation](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- A suite can rot in three ways: **contamination** (test items leaked into prompts, so the model has seen the answers), **saturation** (everything passes, so the score cannot move), and **coverage gaps** (real production cases never tested).
- Fixes: add cases from production failures and harder variants. For always-failing items, a wrong label means fix the suite; a real gap means fix the product.
- Example: 40 items over 6 releases. 34 always passed, 2 always failed, 4 flipped. Only 4 of 40 (10%) can show a change.
- Common confusion: "passes at 99%" is not "great quality"; it may mean "too easy to fail".

## In the barbershop
- Try **S21 flaky_failure_rate**: run the evals with --runs 5, then watch `vague_time_afternoon` for flakiness. See [SCENARIOS](../../barbershop/SCENARIOS.md).
- Try **S24 saturated_suite**: run the evals with --runs 3 and look for cases that always pass; they are flagged saturated. See [SCENARIOS](../../barbershop/SCENARIOS.md).

## Check yourself
**Q1.** Your 60-item suite has passed at 100% for five releases, yet users keep reporting wrong answers on topics the suite never covers. What is the best next step?
A. Celebrate: five perfect releases prove quality is stable.
B. Treat it as saturation plus a coverage gap: add harder cases taken from the production complaints.
C. Lower the pass threshold so the suite gives more signal.
D. Move the suite's example questions and answers into the system prompt so the model learns them.

**Q2.** Another suite: 50 items over 8 releases. 41 always passed, 3 always failed and 6 flipped. The team says, "The suite detects regressions well." What is the best reply?
A. Agreed: 50 items over eight releases is plenty for detection.
B. Keep the 41 always-passing items; they prove the product is stable.
C. The 3 always-failing items are the real regressions, so only they matter.
D. Only 6 of 50 items (12%) can show a change, so the suite is weak at detection; refresh it.

**Q3.** A team pastes the suite's 25 refund questions and their answers into the system prompt "so the bot answers better." Next release, refund scores jump to 100%. What is the problem?
A. Contamination: the model has seen the test answers, so the score no longer shows generalization.
B. Nothing; saturation is fixed because the scores rose.
C. A coverage gap; add more refund questions to the prompt.
D. The judge is biased toward refund answers; recalibrate it.
