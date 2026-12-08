# Topic 7 · Trace analysis at scale

Module: [03 Observability](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- You cannot read millions of traces, so **sample**: keep 100% of errors and slow traces (slow means above a latency line you choose, such as your p95), and a small random share of healthy ones.
- **Aggregate**, then run **failure-cohort analysis**: group failures by model, tool, tenant or `stop_reason`. A **cohort** is a group of requests that share one attribute, such as one tenant.
- A cohort can reveal a systemic cause that no single trace shows. Example: `tool:get_order` fails 30% of the time for one tenant and 0.5% elsewhere.
- Sampling distorts rates. If you keep all errors, the error share in your stored traces is far above the real rate. Compute rates from request counters, or weight each kept healthy trace by 1 ÷ its sample rate (a 2% sample means each kept trace stands for 50 requests).
- Record **grounding traceability**: which retrieved sources and tool results fed each answer, so the answer can be audited later.

## How to spot it in a scenario
- **"Millions of traces" and "limited storage"**. Signal: sample, and keep the failures you need.
- **"Failures spike for one tenant or one tool"**. Signal: a cohort question; group by the attributes.
- **"An auditor asks which documents and tool results produced one answer"**. Signal: grounding traceability is required.
- **"The error rate in the trace store is much higher than the dashboard"**. Signal: the sample over-represents errors; the rate must come from counters.
- **"Someone read one bad trace and proposed a fix"**. Signal: one trace is an anecdote until a cohort shows it is systemic.

## How to solve it
1. **Decide what to keep: 100% of errors and slow traces, and a small random share of healthy ones.** Why: failures are rare and carry the debugging information. Healthy traces mainly show what normal looks like.
2. **Pick the cohort attributes: tenant, tool, model, `stop_reason`, prompt version.** Why: a cause usually shows up as one combination that holds most of the failures.
3. **Count failures per cohort, and compare each cohort's failure share with its share of traffic.** Why: a combination that fails far more than its traffic share is the pattern to explain. Expected result: one cohort holds most failures.
4. **Open a few traces from the top cohort to confirm the mechanism.** Why: the count shows where, and the trace shows why.
5. **For rates, use request counters or weight the sample.** Why: the stored sample over-represents errors, so its rate is biased.
- **Rule:** a pattern across many requests needs aggregates by cohort first, then traces. A one-off failure needs its trace read directly.

## Worked scenario
Your store keeps every error, all slow traces and 2% of healthy traces. Last week there were 50,000 requests and 1,000 errors (a real error rate of 2%). The stored traces show about 50% errors (1,000 of about 1,980 kept). Which way should the team report the error rate?
- A. Report the stored error share, 50%. Wrong: the sample kept all errors and only 2% of healthy traces, so the share is inflated.
- B. Count errors from request-level counters: 1,000 of 50,000, which is 2%. Best: the counter sees every request, not the sample.
- C. Re-sample the stored traces uniformly at analysis time. Wrong: the errors are already over-kept, so a new sample is still biased.
- D. Keep only 2% of errors from now on. Wrong: it lowers the debugging coverage, and the reported rate is still computed from the sample.

## Wrong answers the exam uses
- **"Keep a random 1% of all traces."** A random sample misses most failures, since only 1% of the failures are kept.
- **"Read the most recent traces."** Recent does not mean failing. The sample has to be chosen by outcome.
- **"Report the rate from the stored traces."** The sample is biased toward errors. Use the counters.
- **"Read one failing trace and fix it."** One trace cannot show that a problem affects a whole tenant or tool.

## In the barbershop
- Look at `GET /api/obs/conversations` in [server.ts](../../barbershop/server.ts): each row has a `handoff_reason`, so you can count conversations per reason. That is a cohort count.
- Try **S01 auth_error**: the conversation is flagged with reason `auth_error`, so it shows up in that cohort.
- The barbershop does not sample: `logEvent` writes every event. That is fine at demo volume, but at scale you would apply the sampling rules above. See [db.ts](../../barbershop/db.ts).

## Check yourself
**Q1.** Your system produces 2 million traces a day. Failures cluster, and storage is limited. Which sampling plan is best?
A. Keep 100% of errors and slow traces, plus a small share of healthy traces.
B. Keep a random 1% of all traces, errors included.
C. Keep only the first 1,000 traces each day.
D. Keep 100% of all traces forever.

**Q2.** Failures for `tool:get_order` spike, but only for one tenant. Which analysis is best to find the cause?
A. Read the one failing trace in detail and assume it represents the rest.
B. Check the average latency across all tenants.
C. Group the failures by tenant, tool, model and `stop_reason` to see which combination they share.
D. Delete the sampled traces and wait for new ones.

**Q3.** An auditor asks which retrieved documents and tool results produced one specific answer last month. Which practice makes this possible?
A. Store only the final answer text.
B. Record which retrieved sources and tool results fed each answer (grounding traceability).
C. Keep only the average token count per request.
D. Sample only errors, so logs stay small.
