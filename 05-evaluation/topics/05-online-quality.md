# Topic 5 · Online quality measurement (live traffic)

Module: [05 Evaluation](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- "Online" means measuring real users' traffic during or after release: sample live requests and score them with a judge or a rule-based check.
- An **A/B test** sends a slice of live traffic (e.g., 10%) to the new version and compares it with the current one.
- User feedback such as thumbs, edits and retries is also a live measurement.
- Example: a new prompt passed offline, but on 10% of traffic the retry rate rose from 8% to 14%. Roll back, then add those cases to the offline suite.
- Common confusion: online measurement complements the offline suite; it never replaces it.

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
