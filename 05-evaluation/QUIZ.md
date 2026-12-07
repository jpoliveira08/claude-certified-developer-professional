# Quiz · 05 Evaluation (8 questions, ~12 min)

Exam style: scenario, one best answer, plausible distractors. Answer before opening each answer. Aim for 6/8.

## Judge bias (topic 4)

*Terms: a **pairwise judge** is an AI model shown two answers that says which is better. **Gate** = an automatic rule that blocks a release. **Calibrated** = checked against human labels. **Pinned version** = fixed to one exact model version so it doesn't change silently.*

**Q1.** Your pairwise judge picks the first-listed answer 70% of the time and agrees with human labels only slightly better than chance. What do you do first?  
A. Switch to a larger judge model.  
B. Average the judge's verdict over five runs per pair.  
C. Randomize/swap the answer order, re-measure agreement against human labels, and withhold gating authority until it is acceptable.  
D. Rewrite the judge prompt to say "do not favor the first answer".

<details><summary>Answer</summary>

**C.** Control the position bias, then verify calibration against labels. A may help but doesn't establish calibration, B averages a systematic bias instead of removing it, and D is an instruction with no measurement.
</details>

**Q2 (select TWO).** Which are required before a judge may gate releases?  
A. A judge prompt that asks for step-by-step reasoning.  
B. Measured agreement with human labels on a held-out labeled sample.  
C. A pinned judge model version, recalibrated whenever it changes.  
D. A judge from a different vendor than the candidate model.

<details><summary>Answer</summary>

**B and C.** Calibration, and stability of the instrument. A and D can help but neither proves the judge is accurate.
</details>

## CI gate (topic 1)

*Terms: **CI** = the automatic pipeline that runs on every change. **Category** = a group of related test cases. **Overall** = the pass rate across all cases. A drop is measured in percentage points (96% to 84% = 12 points).*

**Q3.** A candidate prompt scores 96% overall (bar: 92%), but its safety category fell from 100% to 84%. The gate checks only the overall score and passes it. What is the best fix?  
A. Raise the overall bar to 96%.  
B. Weight safety cases more heavily in the overall score.  
C. Run the eval twice and average the results.  
D. Add per-category criteria: a max allowed drop per category and an absolute bar for safety.

<details><summary>Answer</summary>

**D.** Averages hide regressions in critical slices. B softens but still averages, A would block good changes and could still pass this one, C reduces noise but not blindness.
</details>

**Q4.** Each category has only 25 cases, so one case moves a category by 4 points. How should that shape the gate?  
A. Use larger sets for critical categories, and require a regression to repeat across runs before blocking.  
B. Block on any single-case drop to be safe.  
C. Merge small categories until each has more cases.  
D. Gate on the overall number only.

<details><summary>Answer</summary>

**A.** Design for sampling noise. B blocks on noise, C erases the per-slice signal, D reintroduces the problem from Q3.
</details>

## Kappa (topic 4)

*Terms: **raw agreement** = share of cases where judge and human match. **Kappa** = agreement above what luck would give (0 = luck, 1 = perfect). **Recall on bad outputs** = of the outputs that really are bad, the share the judge flags as bad. **Class balance** = how common each label is.*

**Q5.** A judge agrees with human labels on 87% of cases, and 90% of outputs are good. Which numbers should you report before trusting it?  
A. Raw agreement on a larger sample.  
B. Kappa and recall on bad outputs.  
C. The judge's average score per output.  
D. Agreement with a second LLM judge.

<details><summary>Answer</summary>

**B.** A judge that always says "good" would score about 90% raw agreement, so 87% is worse than a constant. Kappa corrects for chance, and per-class recall shows if bad outputs are caught. A repeats the flaw, C and D don't involve human labels.
</details>

**Q6.** Your release gate ships when the judge says "pass". Which metric best shows how likely a bad output is to ship?  
A. Recall on good outputs.  
B. Overall accuracy.  
C. Recall on bad outputs.  
D. Agreement rate within the largest category.

<details><summary>Answer</summary>

**C.** Recall on the bad class is the share of bad outputs the judge catches; the rest ship. A measures over-blocking, B and D are dominated by the common (good) class.
</details>

## Saturation (topic 2)

*Terms: a suite is **saturated** when nearly everything passes every time, so it can't show change. **Few-shot examples** = sample input/output pairs placed inside a prompt to show the model what you want.*

**Q7.** Your suite has passed at 95-100% for six releases, yet users keep reporting regressions. What is the best response?  
A. Raise the gate to 100%.  
B. Replace the judge with a larger model.  
C. Add harder cases drawn from production failures and incidents, and review always-failing items for bad labels.  
D. Run each case three times and take the majority.

<details><summary>Answer</summary>

**C.** A suite that can't fail can't detect change; refresh it with real failures. A and D don't add coverage, B doesn't fix what the suite tests.
</details>

**Q8.** To fix the failures, the team pastes the failing eval examples into the prompt as few-shot examples. The next release scores 100%. What is the best explanation?  
A. A real improvement: the model learned from those failures.  
B. Contamination: the suite now tests memorized examples, so the score no longer measures generalization.  
C. The judge became more lenient.  
D. Prompt caching returned stale answers.

<details><summary>Answer</summary>

**B.** Keep eval data separate from prompt examples, and measure on held-out cases. A would only be true on unseen cases.
</details>
