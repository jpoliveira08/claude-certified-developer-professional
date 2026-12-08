# Topic 5 · Online quality measurement (live traffic)

Module: [05 Evaluation](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Online** = measuring real users' traffic during or after release. Offline tests (topics 1-3) use saved cases; live traffic shows what users really ask.
- Sample live requests and score them with a judge (topic 4) or a rule-based check (plain code that tests a fact, such as "the reply contains a price").
- An **A/B test** sends a fixed slice of live traffic (e.g., 10%) to the new version and keeps the rest on the current one, over the same days.
- User feedback is also a live signal: thumbs, edits, **retries** (the customer asks again because the answer did not work) and handoffs to a human.
- Common confusion: online measurement complements the offline suite; it never replaces it. Live signals arrive after users have already seen the problem.

## How to spot it in a scenario
- **Offline tests passed, but users report problems.** Signal: real traffic differs from the saved cases; go online.
- **"Does the new version help real users?"** Signal: this needs a live comparison, not a saved-case score.
- **A before/after comparison** ("switch on Monday, compare with last week"). Signal: the week itself changed (holidays, a new campaign, different questions), so the difference is not clean.
- **A small slice** ("10% of conversations"). Signal: compare it with the other 90% at the same time, and check the counts before believing a change.
- **Only the angry messages are read.** Signal: a sample of complaints, not a rate. Count across all live conversations.

## How to solve it
1. **Pick the live signal that shows failure**: retry rate, thumbs down, edits, or handoffs to a human. Why: you can only measure what users do; choose the behavior that means the answer failed.
2. **Split traffic at the same time**: a fixed share (e.g., 10%) to the candidate, the rest to the current version. Why: both groups see the same days and mix of questions, so a difference points to the change.
3. **Compare the same signal in both groups and check the counts.** Example: 12% of 300 is 36 conversations; 7% of 300 is 21. Why: a small group can move by chance, so a gap needs enough conversations behind it.
4. **If the live signal is worse, hold or roll back, and add the failing live cases to the offline suite.** Why: the offline gate should catch this next time.
- **Rule:** a worse live signal on a fair split blocks the rollout, even when every offline gate passed.

## Worked scenario
A new booking-reply prompt is live on 10% of conversations. Over the same two days, the retry rate is 12% on the new prompt (36 of 300 conversations) and 7% on the current prompt (21 of 300). A manager says the gap is noise and wants to ship. What is the best response?
- A. Ship: a gap of 5 points is noise by definition. Wrong: this is an assertion, not a check, and the counts are too small to ignore.
- B. Hold at 10%, read the retried conversations on the new prompt, add them to the offline suite, and re-measure. Best: the team has a concrete failure to explain, and the rollout waits for evidence.
- C. Roll back and delete the new prompt's logs. Wrong: the logs are the evidence needed to find the cause.
- D. Compare the new prompt's retry rate with last month's. Wrong: a different period brings different questions and seasons.

## Wrong answers the exam uses
- **"Offline passed, so live is fine."** Offline cases do not cover everything users ask. Live traffic is the check on that.
- **"Compare with last week."** Time changes too. Use a split that runs at the same time.
- **"Read a few complaints and decide."** Anecdotes are not rates. Sample and count.
- **"Replace the offline tests with live scoring."** Live problems reach users first. The offline gate is the first line of defense.

## In the barbershop
- Try **S25 online_ab**: set `ab_split` to 10 on `/barber`, send a burst of about 10 conversations, then compare the handoff rate of variant A and B in `/obs`. See [SCENARIOS](../../barbershop/SCENARIOS.md).

## Check yourself
**Q1.** A new prompt passed every offline gate. On 10% of live traffic (an A/B test), the retry rate rose from 6% to 11%. What is the best action?
A. Roll back the change and add the failing live cases to the offline suite.
B. Keep it: the offline gates passed, and retry rate is only a noisy signal.
C. Replace the offline suite with live scoring from now on.
D. Ship to 100% and watch; a 5-point rise is normal variation.

**Q2.** Your offline suite has 100 cases, but users now ask about a topic none of them cover. Which measurement addresses this gap?
A. Add 100 more offline cases of the same types.
B. Raise the offline threshold from 92% to 95%.
C. Lower the judge's temperature so scores are steadier.
D. Sample live requests, score them, and watch thumbs, edits and retries on live traffic.

**Q3.** You want to know whether a new version helps real users more than the current one. Which setup is right?
A. Switch everyone to the new version on Monday and compare with last week's numbers.
B. Send a fixed share (e.g., 10%) of live traffic to the new version and compare it with the current version.
C. Replace the offline gate with live scoring and release when the live score rises.
D. Score only the requests users complained about.
