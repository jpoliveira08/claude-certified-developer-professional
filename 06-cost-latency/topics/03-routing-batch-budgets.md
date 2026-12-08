# Topic 3 · Model routing, batch, budgets

Module: [06 Cost and latency](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- Routing (also called a cascade) sends easy tasks to a cheaper, faster model (Haiku-class) and escalates hard or low-confidence ones to a stronger model. Evals (tests that score output quality on a fixed set of cases) must show quality holds for the cheap model on that kind of task.
- Batch (the Message Batches API) is asynchronous: you submit many requests, and results come back later. It is priced at 50% of standard prices. Results are available when all requests are done or after 24 hours, whichever comes first, and a batch not finished within 24 hours expires. Use it for work nobody waits on; realtime is for anything a user is waiting for.
- A per-tenant budget (a spending limit for one customer account) meters tokens or cost for each tenant and is checked before each call. Over budget: reject, queue, or downgrade the model.
- Example: a nightly job that classifies 1M documents, with results needed by morning, belongs in Batch, not in realtime calls. A batch holds at most 100,000 requests or 256 MB, whichever is reached first, so the 1M documents go in several batches.
- Common confusion: using Batch for user-facing requests. Results are not immediate, so it is wrong for anything a user is waiting on.

## How to spot it in a scenario
- The stem says most requests are simple and one model handles all of them. Routing is the candidate, and the test is whether evals show the cheap model is good enough on the simple cases.
- The stem says "nobody waits for the result" or gives a deadline like "by Monday" or "by morning". This means Batch.
- The stem says a user, chat, or checkout is waiting. This means realtime, and Batch is ruled out.
- The stem describes one tenant that went far over its allowance, or a shared plan with a monthly limit. This means a budget, and the check must happen before the spend.
- The stem offers a monthly invoice review, an alert, or a daily total as the control. These detect overspend after it happened, so they are not enough.

## How to solve it
1. Ask: does a person wait for this answer? Why: a waiting user needs realtime; if nobody waits, Batch is cheaper and allowed.
2. For each kind of task, ask: do evals show the cheap model passes? Why: routing saves money only when quality holds; if not, the strong model stays.
3. Put a confidence or escalation rule on top: low-confidence or hard cases go to the stronger model. Why: the cheap model handles the easy majority, and the hard tail still gets quality.
4. For tenants, meter usage per tenant, and before each call check the budget. Why: the call is the moment you can still stop the spend.
5. Over budget → reject, queue, or downgrade. Under concurrent requests, reserve the estimated cost at check time, then settle with the actual cost. Why: many requests can pass one check at the same moment and overshoot together.

Rule that picks the answer: Batch if no one waits; route to the cheap model only where evals prove it holds; enforce tenant budgets before the call, not after.

## Worked scenario
A chat product sends every message to its strongest model. The team's eval set has 100 cases; the cheaper model passes 98 of the 100 store-hours and price questions, the same as the strong model. The complex refund questions were never tested on the cheap model. Users wait for each reply. Which change is best?
- **Route store-hours and price questions to the cheaper model, keep the strong model for the rest, and re-run evals on the routed set**: cost drops on the simple questions and the pass rate stays near 98%. Best, because each part is backed by evidence.
- **Move the chat to Batch**: users are waiting, and Batch results are not immediate. Fails.
- **Switch every message to the cheap model**: the refund questions were never tested on it, so quality there is unknown. Fails the "evals first" rule.
- **Lower max_tokens for every message**: can cut answers short and does not choose a model. Fails.

## Wrong answers the exam uses
- **Batch for everything, to save money**: tempting because the discount is real. It fails the moment a user is waiting.
- **Cheapest model for everything, with no evals**: tempting because it is the largest saving. It fails because quality is unknown.
- **Monthly invoice review, or an alert at 80% of budget**: tempting because it is visibility. It detects the overspend after it happened, and nobody may read it in time.
- **Rate limit per key**: tempting because it looks like a cap. It limits how fast requests arrive, not how much money is spent in total.

## In the barbershop
- The barbershop uses one model for everything (`MODEL` in [config.ts](../../barbershop/config.ts)), so it has no routing or per-tenant budget to try.
- Try **S19 batch_reminders** (the batch path, not yet run live): book a corte for tomorrow at 10:00. On `/barber`, set `batch_reminders` = `1`, then click **+1 h**. Expected: the reminder starts with `Olá!` (a model draft), not `Lembrete:` (the template). The events log shows a batch id. See [SCENARIOS](../../barbershop/SCENARIOS.md).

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
