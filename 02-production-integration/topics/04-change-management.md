# Topic 4 · Change management: models and prompts

Module: [02 Production integration](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Model migration**: a new model version can change behavior (formatting, tool-call habits). Run your **eval suite** (a fixed set of test cases with scored answers) on the new model before you switch, and read the migration guide.
- **Deprecation**: a model is retired on a published schedule. Track the date so you migrate before calls start failing.
- **Prompts are code**: version them, review them, and roll out in stages. A **canary** sends a small share of traffic first (5%, then 25%, then 100%), and each stage must pass an **eval gate** (a minimum eval score) before moving on.
- Example: a prompt at 5% holds its scores, so it moves to 25%. At 25% the scores drop, so you roll back to the previous version at once.
- Common confusion: a canary is not a launch. The eval gate decides each step, and jumping straight to 100% is the trap.

## In the barbershop
- Try **S25 online_ab**: set `ab_split=10`, start a burst of about 10 conversations, and compare the handoff rate of variant A and variant B in the `/obs` health numbers. See [SCENARIOS](../../barbershop/SCENARIOS.md).

## Check yourself
**Q1.** A newer model version has better release notes, and your team wants to switch production today. What should happen first?

A. Run your eval suite on the new model and read the migration guide for breaking changes, then switch.
B. Switch today and watch for user complaints.
C. Skip evals, since the vendor already tested the model.
D. Pin the old model permanently and never review it.

**Q2.** You change a system prompt. The 5% canary holds quality, so you move to 25%. Quality then drops. What is the best action?

A. Ship the change to 100% to collect more data faster.
B. Keep the rollout at 25% and wait for user reports.
C. Roll back to the previous prompt version instantly, then fix the failing evals offline.
D. Freeze the prompt and never change it again.

**Q3.** A model your app uses is announced as deprecated, with a retirement date in three months. Nothing is broken yet. What is the best action?

A. Ignore it until calls start failing.
B. Plan the migration now: run evals on the replacement and switch before the retirement date.
C. Switch to the newest model immediately, without evals.
D. Remove the eval gate so future migrations are faster.
