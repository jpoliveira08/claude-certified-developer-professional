# Topic 3 · Model routing, batch, budgets

Module: [06 Cost and latency](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- Routing (also called a cascade) sends easy tasks to a cheaper, faster model (Haiku-class) and escalates hard or low-confidence ones to a stronger model. Use evals (tests of output quality) to confirm quality holds.
- Batch is asynchronous processing that costs less. Use it for work nobody waits on, such as nightly classification or backfills; realtime is for interactive use.
- A per-tenant budget meters tokens or cost for each tenant and is enforced before the call: reject the request, queue it, or downgrade the model.
- Example: a nightly job that classifies 1M documents, with results needed by morning, belongs in Batch, not in realtime calls.
- Common confusion: using Batch for user-facing requests. Batch results are not immediate, so it is wrong for anything a user is waiting on.

## In the barbershop
- Try **S19 batch_reminders**: turn on `batch_reminders` on `/barber`, then advance the fake clock 24 hours (`POST /api/clock/advance`). The events show a batch id. See [SCENARIOS](../../barbershop/SCENARIOS.md).

## Check yourself
**Q1.** A support product sends every ticket to its strongest model. Most tickets are simple questions with fixed answers. Which change cuts cost without losing quality?
A. Send all tickets to the cheapest model, with no evals.
B. Move all tickets to Batch, since asynchronous calls are always cheaper for support.
C. Route easy tickets to a cheaper, faster model, escalate hard or low-confidence ones, and validate with evals.
D. Lower max_tokens for every ticket to the minimum allowed.

**Q2.** A team backfills labels for 500,000 old support tickets. Nobody is waiting on any single result, and all labels are due by Monday. Which design fits best?
A. Batch processing with a cheaper model that evals show is good enough.
B. Realtime calls with the strongest model, so each result comes back fast.
C. An interactive streaming session for each ticket.
D. One agent loop per ticket, using the strongest model.

**Q3.** A tenant on a shared plan has used its monthly token allowance by mid-month and keeps sending requests. The provider wants spend capped at the allowance. When should the check happen?
A. After the monthly invoice, so the overage can be billed.
B. Before each call: check the tenant's metered usage, then reject, queue, or downgrade the request if it is over budget.
C. Once a day in a batch job that totals usage.
D. When the response returns, by counting its tokens.
