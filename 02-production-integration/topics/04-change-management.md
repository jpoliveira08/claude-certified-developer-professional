# Topic 4 · Change management: models and prompts

Module: [02 Production integration](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Model migration**: a new model version can change behavior (formatting, tool-call habits). Run your **eval suite** (a fixed set of test cases with scored answers) on the new model before you switch, and read the migration guide.
- **Deprecation**: a model is retired on a published date. Track it, so you migrate before calls start failing.
- **Prompts are code**: version them, review them, and roll them out in stages. A **canary** sends a small share of traffic to the new version first (5%, then 25%, then 100%).
- An **eval gate** is a pass/fail check at each stage (for example, quality must not drop below the baseline). A stage moves on only if the gate passes.
- **Rollback** means switching traffic back to the previous version at once. Keep it instant, so a bad change costs minutes, not a release cycle.
- Common confusion: a canary is not a launch. Jumping straight to 100% skips every gate.

## How to spot it in a scenario
- A **vendor release note** or a **new model** tempts the team to switch "today". Signal: the eval suite and migration guide come first.
- A **deprecation notice with a date** appears, while nothing is broken yet. Signal: plan and migrate before the date.
- A change is **rolled out to 100%** or "shipped to everyone" with no staged step. Signal: the missing canary and gate.
- A canary **gate checks only errors**, while the change moves cost or latency. Signal: the gate needs more signals.
- A **tiny sample** (a handful of requests) is used to decide. Signal: too little data to act on either way.

## How to solve it
1. **Name the baseline and the candidate.** Baseline = what runs in production now; candidate = the new model or prompt. Why: every comparison needs both on the same test set.
2. **Run the eval suite on the candidate and read the migration guide.** Why: the suite catches quality shifts; the guide lists known behavior changes (formatting, tool-call habits) to test for.
3. **Set the gate signals, not just errors.** Use quality scores from an eval run on sampled traffic, p95 latency (the time that 95% of requests beat), and cost. Why: a prompt that makes replies 40% longer can keep errors flat while raising cost and latency.
4. **Roll out in stages with a minimum sample at each stage.** Example: 5% of traffic, then 25%, then 100%. Decide only after enough requests have come in. Why: a few requests are noise, and a bad decision in either direction costs more than waiting.
5. **Keep rollback instant.** If a gate fails, send traffic back to the previous version at once, then fix the failure offline with the eval suite. Why: the fix needs time; the users should not wait for it.

**Rule:** change models and prompts through baseline vs candidate, an eval gate that covers quality, latency and cost, staged canaries with enough data per stage, and an instant rollback.

## Worked scenario
A team changes its support prompt to "explain each step fully". The 5% canary shows error rate unchanged, so the release script promotes it to 100%. Two days later the bill is up 35% and p95 latency rose from 2.2 s to 4.1 s. The eval scores were never checked. Which change would have caught it?

- **A. Keep the error-rate gate and extend the canary to 25% sooner.** Wrong: the gate still ignores cost and latency, so the bigger canary would also pass.
- **B. Gate each stage on quality from sampled eval runs, p95 latency and cost, with a minimum sample, and roll back instantly on failure.** Correct: the 35% cost rise and the latency jump fail the gate at the 5% stage, so the rollout stops there and the prompt goes back to the baseline; the fix (shorter replies) is made offline.
- **C. Ship faster so problems surface sooner.** Wrong: the problem surfaces in the bill, not in errors, so speed does not help.
- **D. Ask customers to report slow replies.** Wrong: it is slow feedback, and it is not a gate.

## Wrong answers the exam uses
- **"Switch to the new model, the vendor tested it."** Tempting because the vendor did test it. Wrong: your prompts and tools are not the vendor's test set; run your own evals.
- **"Roll back after 8 bad requests."** Tempting when the numbers look bad. Wrong: a tiny sample is noise, so the gate needs a minimum sample before deciding.
- **"Ship to 100% and watch."** Tempting because it is fast. Wrong: it removes the canary, and the failure reaches everyone.
- **"Never change the prompt or pin the model forever."** Tempting because nothing breaks. Wrong: a pinned model is retired on schedule, and the product stops working when it is.

## In the barbershop
- Try **S25 online_ab**: set `ab_split` = `10`, start about ten conversations, and compare the handoff rate of variant A and variant B in `/obs`, tab *saúde*, table `by_variant`. See [SCENARIOS](../../barbershop/SCENARIOS.md).
- Try **S26 eval_gate**: run `node --env-file=.env barbershop/evals/run.ts --min-pass 0.9; echo $?`. The last line is `0` when at least 90% of cases pass, and `1` when below. This is a gate in code: a failing candidate blocks the release. See [SCENARIOS](../../barbershop/SCENARIOS.md).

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
