# Topic 4 · LLM-as-judge

Module: [05 Evaluation](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- A **judge** is a model that grades outputs. It is cheap and scalable, but it is a measuring instrument that must be **calibrated**: checked against human labels first.
- **Cohen's kappa** measures agreement beyond chance: 0 is luck, 1 is perfect. Low agreement means the judge cannot gate releases.
- Biases to test: **position** (favors the first or second answer; swap the order and count flips), **verbosity** (favors longer answers), and **self-preference** (favors its own model family).
- Example: 100 outputs, 90 good. Raw agreement is 87%, but a judge that always says "good" would also score 90% by luck. Kappa is 0.17, and recall on bad outputs is 2 of 10 (20%).
- Common confusion: "use a bigger judge" is not calibration; measuring agreement with human labels is.

## In the barbershop
- Try **S22 position_bias**: have the judge compare two answers in both orders and count how often the winner flips. See [SCENARIOS](../../barbershop/SCENARIOS.md).
- Try **S23 kappa_labels**: rate replies thumbs up or down in `/barber`, then measure how often your labels match the judge's. See [SCENARIOS](../../barbershop/SCENARIOS.md).

## Check yourself
**Q1.** In pairwise tests, your judge prefers whichever answer is shown first. When you swap the order, the winner changes in 40 of 100 pairs. What should you do?
A. Trust the judge: a clear preference for the first answer is a strong signal.
B. Switch to a bigger judge model, which removes position bias.
C. Average the two orders and drop the human labels.
D. Randomize or swap the order, require consistent verdicts, and calibrate before the judge gates anything.

**Q2.** Your vendor silently updates the judge model. Scores on the same outputs shift by 6 points overnight, and the release gate uses this judge. What is the right step?
A. Keep gating; the new scores are presumably more accurate.
B. Pin the judge version, re-calibrate against human-labeled cases, and hold gating until agreement is confirmed.
C. Average the old and new scores for a week.
D. Switch to a bigger judge model to get better numbers.

**Q3.** A colleague says, "The judge is calibrated: it agrees with humans 87% of the time, above our 80% target." On 100 outputs, 90 are good. What is the best response?
A. Agreed: 87% beats the target, so the judge can gate releases.
B. Ask for 1,000 more outputs before looking at anything else.
C. Check Cohen's kappa and recall on bad outputs; the 87% may be luck from the majority class.
D. Use a bigger judge model, since 87% is already near the top.
