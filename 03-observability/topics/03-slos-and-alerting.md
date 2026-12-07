# Topic 3 · SLIs, SLOs, alerting

Module: [03 Observability](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- An **SLI** (service level indicator) is a number you measure, such as "% of tasks that finish successfully" or "p95 latency".
- An **SLO** (service level objective) is the target for that number, such as "99% over 30 days". That leaves 1% of tasks allowed to fail.
- **p95** means 95% of requests are faster than this value. Slow tails hide in p95 and p99 and in per-tenant slices, not in the average.
- Alert on **SLO burn** (how fast you are using up the allowed failures), not on every blip.

## In the barbershop
- Look at `GET /api/obs/health` in [server.ts](../../barbershop/server.ts): `llm_latency_ms.p95` and `handoff_rate` are the kind of SLI numbers you would set an SLO target on.

## Check yourself
**Q1.** Your SLO is "p95 latency under 3 seconds over 30 days". The dashboard average is 1.1 seconds, but tenant Y keeps complaining. Which alert design is best?
A. Alert when the overall average latency rises above 1.1 seconds.
B. Alert on any single request slower than 3 seconds, so no slow request is missed.
C. Do not alert, because the average is fine.
D. Alert on p95 latency per tenant against the 3-second target, so the slow tail shows up.

**Q2.** Your SLO is "99% of tasks succeed over 30 days". A deploy causes 30 seconds of failures, then recovery. Which alert is best?
A. Page someone for every failed task.
B. Alert on how fast the SLO is burning, not on each short blip.
C. Page whenever the error rate is above zero for any minute.
D. Remove the SLO and alert on the raw failure count only.

**Q3.** A dashboard shows that 99.2% of tasks succeeded this month. The team's rule is 99% over 30 days. Which statement is correct?
A. 99.2% is the SLO, and 99% is the SLI.
B. Both numbers are SLIs, and neither is a target.
C. 99.2% is the SLI, and 99% is the SLO target.
D. 99.2% is the p95 latency, and 99% is the alert threshold.
