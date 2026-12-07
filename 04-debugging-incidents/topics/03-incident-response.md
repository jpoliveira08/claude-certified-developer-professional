# Topic 3 · Incident response loop

Module: [04 Debugging and incidents](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Triage** means finding how many users are affected, since when, and what changed (deploy, prompt, model version, provider incident). Check the change log first.
- **Mitigate first, diagnose after**: stop the harm (roll back, **pin** a version to an exact number, fall back, flip a flag) before hunting the root cause.
- **Close the loop**: add a **regression eval** (a saved test that fails if this problem returns), an **alert** (an automatic notification when a metric looks abnormal), and the fix. A **blameless postmortem** is about systems, not people.
- Example: error rate jumps from 1% to 8% at 13:10, and the change log shows a model alias moved at 13:05. The latest change is the prime suspect: pin the previous version, then investigate.
- Common confusion: a 24-hour average hides short incidents (8% for 30 minutes moves a daily average only to about 1.15%). Use a short window.

## In the barbershop
- Practice on `/barber`: add latency or force overload with the toggles, then watch the error and handoff rates in the `/obs` health tab.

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
