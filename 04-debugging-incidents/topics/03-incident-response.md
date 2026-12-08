# Topic 3 · Incident response loop

Module: [04 Debugging and incidents](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Triage** means finding how many users are affected, since when, and what changed (a deploy, a prompt edit, a model version, a provider incident). Check the change log first.
- **Mitigate first, diagnose after.** Stop the harm with a reversible action: roll back, **pin** a model to an exact version (so a name that can point to a newer model cannot move), fall back, or flip a **feature flag** (a switch that turns a change on or off without a deploy).
- **Close the loop:** add a **regression eval** (a saved test that fails if this problem returns), an **alert** (an automatic notification when a metric looks abnormal) and the fix. A **blameless postmortem** is a write-up about the system, not the person.
- Example: the error rate goes from 1% to 8% at 13:10, and the change log shows a model alias moved at 13:05. The latest change is the prime suspect: pin the previous version, then investigate.
- Common confusion: a 24-hour average hides short incidents. 8% for 30 minutes adds about 0.15 points to a daily average (30 ÷ 1440 × 7), so 1% becomes about 1.15%. Use a short window.

## How to spot it in a scenario
- **"Users are affected now", "since 09:00", "error rate up".** Signal: the incident is live. Stopping the harm comes before finding the root cause.
- **A change happened just before the jump** ("deployed at 10:38", "alias moved overnight"). Signal: the change log is the first suspect, and rolling it back is usually the cheapest mitigation.
- **"The root cause is still unknown".** Signal: do not wait for it. The question wants a mitigation step.
- **The alert did not fire during a real spike.** Signal: check the window and threshold. A long average hides short spikes.
- **A postmortem action such as "be more careful".** Signal: not testable. The better answer adds a regression eval or an automated alert.

## How to solve it
1. **Triage (first minutes).** Measure who is affected, since when, and what changed in the last few hours. Why: the time the problem started matches a change, and that change is the first suspect.
2. **Mitigate before root cause.** Choose the cheapest reversible action that stops the harm: roll back, pin, fall back or flip the flag. Why: users are harmed now, and a rollback needs no diagnosis and can be undone.
3. **Confirm the mitigation.** Check that the error rate returns to its normal level (for example, 1%). Why: if it does, the change was the cause; if it does not, the cause is elsewhere and the change was not the cause.
4. **Diagnose away from users.** Use traces (topic 1) and replays (topic 2) on the broken version. Why: once the harm has stopped, there is time to find the first wrong step.
5. **Close the loop.** Add a regression eval, an alert on a short window, and the fix; then write a blameless postmortem. Why: an eval and an alert run automatically, so the next repeat is caught without anyone remembering.
- **Alert example (assumed numbers):** the normal error rate is 1% with a standard deviation (σ, how much the rate normally wobbles) of 0.075 points. Alert threshold = mean + 3σ = 1 + 3 × 0.075 = 1.225%, about 1.23%. The 3 is a common choice for "unusual", not a law.
- **Rule:** mitigate with the reversible change first, then diagnose, then add an eval and an alert. Any answer that delays mitigation for diagnosis is wrong.

## Worked scenario
At 10:38 a deploy changed the description of the booking tool. From 10:40 the wrong-booking rate rose from 0.5% to 4%, and customers are being booked at the wrong times right now. Traces show the model is choosing the wrong tool arguments.

What is the best first action?
- A. Read 200 traces to find the cause before touching anything. Wrong: customers keep getting wrong bookings while you read.
- B. Roll back the 10:38 deploy, confirm the rate returns to about 0.5%, then diagnose on the broken build. Best: the harm stops in minutes, and the diagnosis continues without customers affected.
- C. Ask the team to re-read the tool-description guidelines and be more careful next time. Wrong: not testable, and it does not stop this failure.
- D. Wait for the midnight daily report to see if the rate settles. Wrong: a daily average hides the spike, and the harm continues.

## Wrong answers the exam uses
- **"Find the root cause first."** Tempting, because it feels responsible. It delays the mitigation that stops the harm.
- **"Write a postmortem" or "be more careful".** Tempting, because it closes the ticket. Not testable, so it does not stop a repeat.
- **"Wait for the daily average."** Tempting, because averages look stable. They hide short incidents.
- **"Rewrite every prompt" or "switch models" now.** Tempting, because it looks like a fix. It is a large, untested change made during the incident. Use a reversible switch first.

## In the barbershop
- On `/barber`, set `latency_ms` (adds delay to each model call) or `overload_next` = N (the next N model calls fail with an overload error, from the code in agent.ts). Send messages on `/`, then watch the health tab of `/obs`, which reads `/api/obs/health` (server.ts) and shows `tool_error_rate` and `handoff_rate`.
- A switch you can flip back: `mode` = `workflow` (S16) is a fallback-style change, reversed by setting `mode` back to `agent`.
- A regression eval: S26 eval_gate runs `--min-pass 0.9` and exits with `1` below 90%. S24 warns that a case that always passes (saturated) cannot show a regression. See [SCENARIOS](../../barbershop/SCENARIOS.md).

## Check yourself
**Q1.** Since 09:00, about 8% of user answers are broken, up from 1%. The change log shows the model alias was moved overnight, and the root cause is still unknown. What is the best FIRST action?
A. Finish the root-cause analysis on traces, then decide whether to roll back.
B. Post a status update, then wait for the root cause before changing anything.
C. Pin the previous model version to stop the harm, then investigate with traces.
D. Rewrite every prompt so it works with the new model version.

**Q2.** After the incident is mitigated, the postmortem action reads: "Be more careful when changing models." What is wrong with it?
A. It is not testable or automated, so it will not stop a repeat; add a regression eval, an alert and the fix.
B. It is fine, since postmortems should keep action items general.
C. It is the most valuable outcome, since it changes team culture.
D. It is fine, since the fix already shipped.

**Q3.** A 30-minute outage pushed the error rate to 8%, but the on-call alert never fired. The alert uses a 24-hour average. What is the best fix?
A. Raise the alert threshold to 20% so it fires less often.
B. Use a short window so a 30-minute spike is visible to the alert.
C. Add more traffic to the metric so the average becomes larger.
D. Alert on a daily report, since daily averages are more reliable.
