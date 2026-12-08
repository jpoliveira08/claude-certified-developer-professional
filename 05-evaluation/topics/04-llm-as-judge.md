# Topic 4 · LLM-as-judge

Module: [05 Evaluation](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- A **judge** is a model that grades outputs. It is cheap and scalable, but it is a measuring instrument: it must be **calibrated**, meaning checked against human labels, before it may gate a release.
- **Cohen's kappa** measures agreement beyond chance: 0 is luck, 1 is perfect. Raw agreement can flatter you when one label dominates.
- Biases to test for: **position** (favors the first or second answer), **verbosity** (favors longer answers), **self-preference** (favors its own model family).
- Example: 100 outputs, 90 good. Raw agreement is 87%, but a judge that always says "good" would score 90% by luck. Kappa is 0.17, and recall on bad outputs is 2 of 10 (20%): the judge catches only 1 in 5 bad replies.
- Common confusion: "use a bigger judge" is not calibration. Measuring agreement with human labels is.

## How to spot it in a scenario
- **A model scores outputs and the team plans to gate on it.** Signal: calibrate first; a gate built on an unchecked judge is a guess.
- **A headline agreement like "87%" with no kappa or class counts.** Signal: check how many outputs are good versus bad; the 87% may be the majority class.
- **Pairwise judging** (the judge picks the better of two answers). Signal: test position bias by swapping the order.
- **The judge model changed** (vendor update or upgrade) and scores moved on the same outputs. Signal: **judge drift**. Pin the version and recalibrate.
- **A vague instruction** ("is this good?") with no criteria. Signal: the judge has no stable standard; write a rubric.

## How to solve it
1. **Collect a human-labeled sample** of the same kind of output the judge will grade. Why: the judge needs a trusted reference; keep it apart from the examples you tune the prompt with.
2. **Test position bias.** For pairwise judging, run each pair in both orders and count flips (the winner changes when the order is swapped). Why: a flip means the judge is reacting to position, not quality.
3. **Compare the judge with the human labels**: raw agreement, Cohen's kappa, and recall on bad outputs (how many truly bad outputs it flags). Why: kappa removes chance agreement, and bad-output recall shows whether the dangerous cases get caught.
4. **Decide what the judge may do.** It may gate only if kappa and bad-output recall are acceptable for the risk. Otherwise it reports numbers but cannot block a release. Why: an untrusted judge turns guesses into release decisions.
5. **Pin the judge version and recalibrate after any change.** Why: a silent model update shifts scores, and the shift would look like a product change.
- **Rule:** a judge gates releases only after it is calibrated on the same kind of output it grades, with its version pinned.

## Worked scenario
A team asks a judge to pick the better of two replies for 60 question pairs. The judge picks whichever reply is shown first in 52 of 60 pairs. Human raters say the two replies are about equally good across the pairs. The team wants to use the judge's win rate as the release gate. What should they do first?
- A. Use the win rate as the gate, since the judge is consistent. Wrong: consistency here means it follows position, not quality.
- B. Swap the order on every pair, count flips, and compare with human labels before the judge gates anything. Best: if most winners flip, the judge is position-biased. Fix: randomize the order and count inconsistent pairs as ties, then re-measure agreement.
- C. Ask the same judge to write a rubric and grade again. Wrong: it is the same instrument with no human check.
- D. Average five runs per pair in the same order. Wrong: averaging keeps the same lean, so the bias survives.

## Wrong answers the exam uses
- **"Use a bigger judge model."** Size does not show agreement with humans. Calibration does.
- **"Report raw agreement only."** A high number can be the majority class. Add kappa and recall on bad outputs.
- **"Average the runs" or "tell the judge not to favor the first answer."** Averaging keeps a bias; an instruction is not a measurement. Only a swap test shows whether it is gone.
- **"Check the judge with a second AI judge from another vendor."** A second unverified judge does not replace human labels. It can add information, but it proves nothing alone.

## In the barbershop
- Try **S22 position_bias**: have the judge compare two answers in both orders and count how often the winner flips. See [SCENARIOS](../../barbershop/SCENARIOS.md).
- Try **S23 kappa_labels**: rate replies thumbs up or down in `/barber`, then measure how often your labels match the judge's. `kappa.ts` prints agreement and kappa but not recall on bad replies; count that from your ratings. See [SCENARIOS](../../barbershop/SCENARIOS.md).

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
