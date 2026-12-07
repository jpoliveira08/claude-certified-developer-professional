# Topic 2 · Verification and AI code review

Module: [08 Agent fleet operations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Verification**: when generation outpaces human review, the bottleneck moves to checking. Add automated checks (tests, linters, type-check) and AI review.
- **Shadow mode**: the AI reviewer comments but cannot block merges. Compare its comments with human reviews, calibrate, and only then let it gate.
- **Precision**: of the AI's comments, the share that were real issues. **Recall**: of the real issues, the share the AI found.
- **Oversight design**: humans review risk-ranked changes (auth, payments, migrations) first, not every change equally.
- Example: week 2 had 48 AI comments, 32 real (precision 0.67) over 12 PRs. Not ready.
- Example: week 10 had 180 comments, 174 real (precision 0.97) over 60+ PRs. Ready to gate, but recall is 0.75, so humans still review.
- **Common confusion**: gating is not AI approval, since a human still approves. Gate on precision first: a false alarm blocks work, while a miss changes nothing compared with today.

## In the barbershop
- The eval cases in [cases.json](../../barbershop/evals/cases.json), run by [run.ts](../../barbershop/evals/run.ts), are the automated check: a broken case shows that a change made things worse.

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
