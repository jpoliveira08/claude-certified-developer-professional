# Topic 3 · SLIs, SLOs, alerting

Module: [03 Observability](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- An **SLI** (service level indicator) is a number you measure, such as "% of tasks that finish with a usable result" or "p95 latency".
- An **SLO** (service level objective) is the target for that number, such as "99% over 30 days". The 1% you may miss is the **error budget**: the failures the target allows. Example: 30,000 tasks in 30 days at 99% allows 300 failures.
- **p95** means 95% of requests are faster than this value. Slow tails hide in p95 and p99 and in per-tenant slices, not in the average.
- Alert on **SLO burn** (how fast you are spending the error budget), not on every blip. Example: the budget allows 10 failures a day on average (300 ÷ 30); 50 failures a day spends it five times too fast.

## How to spot it in a scenario
- **A target with a percentile and a window** ("p95 under 3 s over 30 days"). Signal: the SLI is that percentile, and the window sets the budget.
- **"The average is fine, but one customer complains"**. Signal: a tail or a slice (one tenant) is hidden by the global number.
- **"A deploy caused a short burst of errors"**. Signal: a blip uses a small part of the budget; the alert should depend on the burn, not on the single failure.
- **"Failures run at a steady rate for days"**. Signal: the budget is burning fast, even if the monthly total still looks fine.

## How to solve it
1. **Write the SLI as a count: good results divided by all results.** Example: usable answers ÷ all agent runs. Why: an SLO is a target on an SLI, so without a measured definition there is nothing to alert on.
2. **Set the target and the window (for example 99% over 30 days).** Why: the window and target set the error budget, the number of failures you can afford.
3. **Slice the SLI by tenant or feature, and use p95 or p99 for latency.** Why: a global number can look green while one tenant's tail breaks the target.
4. **Alert on the burn rate: the pace at which the budget would run out before the window ends.** Why: a short blip uses a small share of the budget and can wait; a steady problem will exhaust it, so the alert fires while there is still time to act.
- **Rule:** alert when the SLO is at risk, measured for the slice where users feel it. Never alert on an average, and never alert on one request.

## Worked scenario
Your SLO is "99% of tasks succeed over 30 days", which allows 300 failures in 30 days (1% of 30,000 tasks). For three days, about 50 tasks a day have failed (5% of 1,000). Which alert design is best?
- A. Page someone for every failed task. Wrong: 50 pages a day for failures the budget was built to absorb. It is noise, not a signal about the SLO.
- B. Check the success rate only at the end of the month. Wrong: by then the 300 allowed failures are long gone, and the team had no time to act.
- C. Alert only when the 30-day rate drops below 99%. Wrong: this is the same lateness, just described differently.
- D. Alert when the current pace would use the whole budget before the window ends. Best: the pace is 50 a day against 10 allowed a day, so the budget runs out in about 6 days. The alert fires on day one.

## Wrong answers the exam uses
- **"Alert on the average latency."** Averages hide the slow tail that a tenant feels.
- **"Alert on any single failure or slow request."** Pages people for blips the SLO allows. It creates noise without showing the budget is at risk.
- **"Lower the SLO to match current results."** This moves the goal instead of fixing the cause, and it hides the problem.
- **"Use p50, it is the typical user."** The median hides the tail. The SLO is about the slow requests too.

## In the barbershop
- Look at `GET /api/obs/health` in [server.ts](../../barbershop/server.ts): it returns `booking_success_rate` (bookings confirmed ÷ booking attempts), `handoff_rate`, and `llm_latency_ms.p50` and `p95`. These are SLI-style numbers you could set an SLO on.
- Limits to notice: the numbers are one global value, with no per-tenant slice, and nothing sends an alert. You decide by reading `/obs`, tab *saúde*.
- Try **S25 online_ab**: the `by_variant` table shows the handoff rate per prompt variant, a slice of the same idea.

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
