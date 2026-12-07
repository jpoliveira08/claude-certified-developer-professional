# Topic 7 · Trace analysis at scale

Module: [03 Observability](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- You cannot read a million traces, so **sample**: keep 100% of errors and slow traces, and a small share of healthy ones.
- **Aggregate**, then run **failure-cohort analysis**: group failures by model, tool, tenant or `stop_reason`. A **cohort** is a group of requests that share one attribute, such as one tenant.
- A cohort can reveal a systemic cause that no single trace shows.
- Record **grounding traceability**: which retrieved sources and tool results fed each answer, so the answer can be audited later.
- Common confusion: reading single traces suits one-off failures. A cohort pattern needs aggregates, and aggregates can hide a one-off.

## In the barbershop
- Look at `GET /api/obs/conversations` in [server.ts](../../barbershop/server.ts): each row has a `handoff_reason`, so you can count conversations per reason, the same cohort idea.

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
