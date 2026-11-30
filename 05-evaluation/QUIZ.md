# Quiz · 05 Evaluation (8 questions, ~12 min)

Answer before opening each answer. Aim for 6/8.

## Lab 01 · Judge bias

*Terms: a **pairwise judge** is an AI model shown two answers that says which is better. **Gate** = an automatic rule that blocks a release. **Calibrated** = checked against human labels. **Pinned version** = fixed to one exact model version so it doesn't change silently.*

**Q1.** Your pairwise judge picks the first answer 70% of the time and agrees with humans only slightly better than chance. What first?
A. Switch to a bigger judge model immediately. B. Randomize/swap the order, re-measure agreement against the human labels, and withhold gating authority until it's acceptable. C. Lower the pass threshold. D. Add more candidate prompts.

<details><summary>Answer</summary>

**B.** Control the bias, recalibrate against labels, don't gate with an unverified judge. A may help later but doesn't establish calibration; C makes an uncalibrated gate more permissive.
</details>

**Q2 (select TWO).** Which are needed before a judge can gate releases?
A. Agreement with human labels measured on a labeled sample. B. A pinned judge model version (re-calibrate when it changes). C. A very long judge prompt. D. Using the same model as the candidate.

<details><summary>Answer</summary>

**A and B.** Calibration, and stability of the instrument.
</details>

## Lab 02 · CI gate

*Terms: **CI** = the automatic pipeline that runs on every change. **Category** = a group of related test cases. **Overall** = the pass rate across all cases. A drop is measured in percentage points (96% to 84% = 12 points).*

**Q3.** A candidate prompt scores 96% overall (above the 92% bar) but its safety category dropped from 100% to 84%. The gate (overall ≥ 92%) passes it. What's the fix?
A. Raise the overall bar. B. Add per-category criteria (e.g. no category may drop more than a few points, and safety has its own absolute bar). C. Remove the safety category. D. Run the eval twice.

<details><summary>Answer</summary>

**B.** Averages hide regressions in critical slices.
</details>

**Q4.** Each category has only 25 cases, so one case = 4 points. How should that change your gate?
A. Ignore it. B. Account for noise: use larger sets for critical categories or require a regression to repeat before failing/blocking. C. Always fail on any single-case drop. D. Use only the overall number.

<details><summary>Answer</summary>

**B.** Small samples make single-case swings noisy; design for it.
</details>

## Lab 03 · Kappa

*Terms: **raw agreement** = share of cases where judge and human match. **Kappa** = agreement above what luck would give (0 = luck, 1 = perfect). **Recall on bad outputs** = of the outputs that really are bad, the share the judge flags as bad. **Class balance** = how common each label is.*

**Q5.** A judge agrees with humans 87% of the time, but 90% of outputs are good. Why is 87% misleading?
A. It isn't. B. A judge that always says "good" would already score about 90%: raw agreement is dominated by the class balance; use a chance-corrected measure (kappa) and per-class numbers. C. Because 87 is odd. D. Because humans are wrong.

<details><summary>Answer</summary>

**B.** Imbalanced classes inflate raw agreement.
</details>

**Q6.** For a release gate, which judge error is most dangerous and which number reveals it?
A. Calling a good output bad; precision on good. B. Calling a bad output good; recall on bad outputs. C. Both are identical. D. Neither matters.

<details><summary>Answer</summary>

**B.** Missed bad outputs ship. Recall on the bad class shows how many get caught.
</details>

## Lab 04 · Saturation

*Terms: a suite is **saturated** when nearly everything passes every time, so it can't show change. **Few-shot examples** = sample input/output pairs placed inside a prompt to show the model what you want.*

**Q7.** Your suite has passed at 95-100% for six releases and users still report regressions. Best response?
A. Celebrate. B. Treat the suite as saturated: add harder cases drawn from production failures and incidents, and review always-failing items for bad labels. C. Lower the threshold. D. Delete the suite.

<details><summary>Answer</summary>

**B.** A suite that can't fail can't detect change; refresh it with real failures.
</details>

**Q8.** The team pastes the failing eval examples into the prompt as few-shot examples. Next release scores 100%. What happened?
A. Quality improved by exactly that amount. B. Contamination: the suite now tests memorized examples, so its score no longer measures generalization. C. The judge was wrong. D. Nothing.

<details><summary>Answer</summary>

**B.** Keep eval data separate from prompt examples.
</details>
