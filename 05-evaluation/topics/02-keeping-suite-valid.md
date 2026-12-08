# Topic 2 · Keeping a suite valid over time

Module: [05 Evaluation](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- A suite can stop working in three ways:
  - **Contamination**: test items leaked into the prompt or into examples, so the model has seen the answers.
  - **Saturation**: nearly everything passes every time, so the score cannot move.
  - **Coverage gap**: real production cases that the suite never contained.
- Only items whose result **changes** between releases can show a change in quality. Example: 40 items over 6 releases; 34 always passed, 2 always failed, 4 flipped. Only those 4 (10%) moved.
- Fixes: add cases from production failures and incidents, plus harder variants. For an always-failing item, a wrong label means fix the suite; a real gap means fix the product.
- Common confusion: "passes at 99%" is not "great quality". It may mean "too easy to fail".

## How to spot it in a scenario
- **"Passed at 95-100% for several releases" while users complain.** Signal: saturation. The score has stopped moving.
- **Complaints about topics the suite never tests.** Signal: a coverage gap. The fix is new cases, not a new threshold.
- **Suite questions or answers copied into the system prompt or examples.** Signal: contamination. The score rises but says nothing about new inputs.
- **An item that fails in every release.** Signal: either a wrong label or a real product gap. You must decide which before changing anything.
- **"The suite detects regressions well"** with most items always passing. Signal: count the flipping items before you believe it.

## How to solve it
1. **Count each item's results across recent releases**: always pass, always fail, or flipped. Why: only flipping items can show a change, so this tells you how much signal the suite really has.
2. **If the suite is saturated, add harder cases from real production failures and incidents.** Why: those are the places where the product is actually weak.
3. **For each always-failing item, check its label.** Wrong label: fix the suite. Real gap: fix the product. Why: a wrong test blocks good releases; a real failure is a product bug.
4. **Check that eval data stays out of the prompt.** Why: contaminated items measure memory, not the ability to handle new inputs.
- **Rule:** a suite is valid only while it can still fail. If it cannot, change the suite. Never change the threshold to make it pass.

## Worked scenario
A team's 30-item suite ran across 4 releases: 27 items always passed, 3 flipped. A customer complaint arrives about "change my delivery address", which no item covers. What should the team do?
- A. Keep the suite: 27 passes show stability. Wrong: only the 3 flipping items could show a change.
- B. Turn the real conversation into a new labeled case and add it. Best: the suite grows to 31 items, and the new case fails on the current version. That failure is the proof the suite can now see the problem.
- C. Raise the gate from 95% to 99%. Wrong: a stricter bar on the same items changes nothing they test.
- D. Remove the 3 flipping items because they make the score noisy. Wrong: those are the only items that show change.

## Wrong answers the exam uses
- **"A perfect score means the product is good."** A suite that cannot fail cannot show quality. Saturation looks like success.
- **"Tighten the threshold."** The bar changes, but the suite still tests the same narrow set.
- **"Put the eval examples in the prompt so the model does better."** The score rises through memory (contamination), not through better behavior.
- **"Delete the failing or flipping items to clean up the numbers."** This removes the only evidence of change. Check the labels instead.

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
