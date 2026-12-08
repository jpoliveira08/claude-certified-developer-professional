# Topic 2 · Verification and AI code review

Module: [08 Agent fleet operations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Verification**: when agents produce changes faster than people can read them, the bottleneck moves to checking. Checks are automated (tests, linters, type-check) plus AI review.
- **Shadow mode**: the AI reviewer posts comments but cannot block a merge. You measure it before it has any power.
- **Calibrate, then gate**: calibrate means tune the reviewer until its numbers are good enough; gate means its result is required, so a failing review blocks the merge.
- **Precision and recall**: precision = of the AI's comments, the share that point at real issues. Recall = of the real issues, the share the AI found.
- Example: week 2 had 48 AI comments, 32 real. Precision = 32 / 48 = 0.67, so about 1 comment in 3 is a false alarm. Not ready.
- Example: week 10 had 180 comments, 174 real. Precision = 174 / 180 = 0.97, so it is ready to gate. Recall is 0.75, so about 1 real issue in 4 is still missed and humans keep reviewing.
- Assumption: recall needs the total count of real issues, which comes from humans reviewing the same PRs. Comments alone cannot show what the AI missed.
- **Common confusion**: gating is not AI approval; a human still approves. Gate on precision first: a false alarm blocks good work, while a miss costs no more than having no AI review today.

## How to spot it in a scenario
- "Make the AI reviewer a required check starting tomorrow" or "block merges": a gate decision made before measurement. The signal to go to shadow mode first.
- "Developers are bypassing the bot" or "a third of its comments are wrong": a precision problem. False alarms train people to ignore the reviewer.
- "The AI catches 9 of 10 real bugs but 1 in 3 of its comments is noise": the question is which number is the problem. High recall with low precision means calibrate before gating.
- "A huge batch of PRs and few reviewers, some touch payments, auth or migrations": an oversight-design question. Humans review the risky changes first.

## How to solve it
1. Check whether the reviewer already blocks merges. If it does and is noisy, switch it to shadow mode. Why: nothing is at stake while you measure, while a wrong blocker stops good work.
2. Collect, for the same PRs, the AI's comments and the human verdicts. Why: you need both to tell a real issue from a false alarm.
3. Compute precision (real comments divided by all comments) and recall (real issues the AI found divided by all real issues). Why: precision tells you how much noise a gate would add; recall tells you how much humans still have to catch.
4. Calibrate until precision reaches a level the team agrees on, then gate. Why: a gate on a noisy reviewer blocks good work and teaches people to bypass it.
5. Keep humans accountable: risk-rank the PRs so auth, payments and migrations get a human review first. Rule that picks the answer: the correct option measures in shadow mode, calibrates on precision, then gates, with humans still approving the risky changes.

## Worked scenario
A team ran the AI reviewer in shadow mode for two weeks. It left 40 comments on 25 PRs, and humans marked 30 of them as real issues. Humans found 45 real issues in total, and the AI caught 30 of them (recall = 30 / 45 = 0.67). The lead wants the AI check to be required next Monday. What is the best decision?
- A. Make it required now, since 30 of 40 comments were real. Wrong: 10 of 40 are false alarms (1 in 4), and a required check would block good work on those. Expected result: developers start bypassing it.
- B. Keep shadow mode, calibrate the reviewer to raise precision, and gate once the team's agreed precision level is reached, with humans still approving. Correct: the blocker is precision, which can be measured and improved. Recall of 0.67 means humans still review. Expected result: the team records precision again in shadow mode before gating.
- C. Wait until recall is 1.0 before gating. Wrong: no reviewer will reach perfect recall, and the AI's misses cost no more than today's missed bugs.
- D. Let the AI approve PRs that have no comments. Wrong: gating makes the AI's result required, but a human still approves, so humans stay accountable.

## Wrong answers the exam uses
- "Gate now and the team will learn to ignore the false alarms": bypassing removes the check entirely.
- "Gate on comment length, or on a 'critical' label": neither measures correctness. Measure precision in shadow mode.
- "Gate only large PRs": it hides the reviewer's noise instead of fixing it.
- "Wait for perfect recall": no reviewer is perfect. The question is whether it adds value without blocking good work.

## In the barbershop
- The eval cases in [cases.json](../../barbershop/evals/cases.json), run by [run.ts](../../barbershop/evals/run.ts), are the automated check: a broken case shows that a change made things worse.
- S26 eval_gate in [SCENARIOS](../../barbershop/SCENARIOS.md) is the same gate pattern: `run.ts --min-pass 0.9` prints the pass rate and exits with `1` when it is below 0.9. The bar is the flag the person running it picks.

## Check yourself

**Q1.** Your team switches on a new AI reviewer as a required check. In week one, about 1 in 3 of its comments are false alarms, and developers start bypassing it. What should the team have done first?
A. Run the reviewer in shadow mode, compare its comments with human reviews, and calibrate before it gates merges.
B. Keep it as a required check and tell developers to ignore the false alarms.
C. Remove AI review entirely and rely on the humans alone.
D. Gate merges on the length of the AI's comments, since longer comments look more serious.

**Q2.** Week 2 of a shadow trial: 48 AI comments, 32 real, 12 PRs. Week 10: 180 comments, 174 real, over 60 PRs, with recall at 0.75. The team wants to gate merges now. What is the best decision?
A. Keep shadow mode until recall reaches 1.0, since any miss is unacceptable.
B. Gate merges now. Precision is 0.97, so its blocking comments are almost always real, and humans keep reviewing because recall is 0.75.
C. Gate merges now on the week 2 numbers, since 32 of 48 comments were real.
D. Let the AI approve PRs itself, since gating means the AI takes over approval.

**Q3.** A migration PR touches the payment module and a database migration. Reviewers have limited time, and the batch has 200 PRs. Which oversight design fits best?
A. Let the AI review all 200 PRs and have humans skim the rest.
B. Have humans review every PR equally, in arrival order, and extend the deadline.
C. Have humans review the risk-ranked changes first (payments, auth, migrations), instead of treating every change equally.
D. Skip human review for the migration PRs, since they are mechanical.
