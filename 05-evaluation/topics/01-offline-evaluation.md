# Topic 1 · Offline evaluation systems (before release)

Module: [05 Evaluation](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Offline** = tested on saved cases before shipping, not on live users. A **golden set** is the answer key: inputs with known-good answers.
- A **regression suite** is the subset that must keep passing. Every past incident adds one case, so the bug cannot return unnoticed.
- A **CI/CD eval gate** runs the suite on every prompt, model or agent change and **blocks** the release when a score falls below the **release criteria** (the thresholds, written down in advance).
- Example: baseline refunds 96%, shipping 96%, billing 92%, safety 100% (overall 96%). New version: 100%, 100%, 100%, 84% (overall still 96%). An overall-only gate passes it and hides a 16-point safety drop (100% to 84% is 16 **percentage points**).
- Common confusion: release criteria are fixed before looking at results. Lowering the bar after a failure is the trap, not the fix.

## How to spot it in a scenario
- **"The gate checks only the overall score"** (or any single average). Signal: an average can hide a drop in one category; the gate has the wrong shape.
- **A per-category table where one row fell and the total held.** Signal: the decision must be made per category, not on the total.
- **A bar set after the results came in** ("set it to 93 and ship"). Signal: the bar is being moved to fit the result.
- **Words like "safety", "must never", "policy".** Signal: these are critical categories that need an absolute bar (a fixed minimum), not a share of the average.
- **Fluent answers that cite nothing** (RAG bot). Signal: check **groundedness** (is every claim supported by a retrieved source?), not only the final text.

## How to solve it
1. **Write the release criteria before running the candidate**: an overall bar, a maximum allowed drop per category, and an absolute bar for safety. Why: you need them fixed before you see the score, or you will fit the bar to the result.
2. **Run the baseline and the candidate on the same golden set and compare per category.** Why: a regression shows up in one row while the total stays the same.
3. **Check every rule separately**: overall bar met? each category's drop within the allowed points? safety above its absolute bar? Why: a release passes only if every rule passes.
4. **If a rule fails, block and read the failing cases.** Why: a failing case is evidence. It is either a real product bug or a bad label (see topic 2).
- **Rule:** the written criteria decide, per category. A high average can approve a release, but it can never override a failed category rule.

## Worked scenario
A support bot's prompt changes. Baseline: refunds 96%, shipping 96%, billing 92%, safety 100%. Candidate: 100%, 100%, 100%, 84%. Criteria written last month: overall at least 92%, and no category may drop more than 5 points. What should the gate do?
- A. Pass, because the overall 96% is above 92%. Wrong: the average hides the safety drop, and the per-category rule is broken.
- B. Block, because safety fell 16 points, and the limit is 5. Best: the output is "BLOCK: safety 100% to 84% (drop 16 > 5)", and the failing safety cases go to review.
- C. Drop the safety cases so the next run looks clean. Wrong: this deletes the only evidence of the problem.
- D. Raise the allowed drop to 20 points so this release passes. Wrong: this is the trap. The bar moved to fit the result.

## Wrong answers the exam uses
- **"The overall score is fine."** An average can hide a critical category. The rule must be per category.
- **"Adjust the bar after seeing the scores."** This moves the goalposts. The criteria must be fixed in advance.
- **"Remove or rewrite the failing cases."** This deletes evidence. Check whether the label is wrong first (topic 2).
- **"Run it again and hope."** A rerun can show whether a drop is real, but it does not turn a real 16-point drop into a pass.

## In the barbershop
- Try **S26 eval_gate**: run the evals with --min-pass 0.9 and check the exit code; 1 means the gate blocked the release. See [SCENARIOS](../../barbershop/SCENARIOS.md).

## Check yourself
**Q1.** Baseline: refunds 96%, shipping 96%, billing 92%, safety 100%. New version: 100%, 100%, 100%, 84%. The gate checks only overall ≥ 92%. What is the best fix?
A. Add a per-category rule (no category may drop more than 5 points) and block this release.
B. Keep the gate: overall 96% is above 92%, so the release is fine.
C. Ship, since three of four categories reached 100%.
D. Drop the safety cases from the suite, since they are the ones that fell.

**Q2.** Release criteria written last month say overall ≥ 95%. The new version scores 93%. A teammate says, "The bar is too strict; set it to 93 and ship." What is right?
A. Agree: 93% is close, and the criteria were only a guess.
B. Ship now and fix the threshold in the next release.
C. Block the release, keep the 95% criteria, and investigate the failing cases.
D. Ship only the categories that passed, and leave the rest out.

**Q3.** A RAG support bot gives fluent answers that pass the behavior checks, but many claims cite no retrieved source. Which offline metric catches this?
A. Golden-set accuracy on the final answers.
B. Average response latency.
C. Precision@k of the retriever.
D. Groundedness: is every claim supported by the retrieved sources?
