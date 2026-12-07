# Topic 2 · Scale and throughput: find the binding constraint

Module: [02 Production integration](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Rate limits** cap how much you can send: requests per minute and tokens per minute. Measure which one you actually hit before fixing anything.
- **Queue + backpressure**: when demand exceeds capacity, queue the work and slow the producers. Don't retry in a storm.
- **Multi-tenant** (many customers share one system): per-tenant quotas and queues stop one tenant's burst from starving the rest. Per-tenant cost allocation shows who spends what.
- **Batch API**: asynchronous (you collect results later, within hours) and cheaper. Right for work that can wait, never for interactive traffic.
- **Capacity planning**: expected requests × tokens per request, compared with your limits, plus headroom for spikes.
- Common confusion: Batch is cheap because it is slow. A nightly job fits it; a user waiting on a chat reply does not.

## In the barbershop
- Try **S04 rate_limit**: set `inject_error=rate_limit`, `inject_count=2`, send a message, and watch the wait on the `retry-after` hint before the reply succeeds. See [SCENARIOS](../../barbershop/SCENARIOS.md).
- Try **S09 concurrent_messages**: press "rajada (3 msgs)" and see the queued turns run one at a time, never mixed. See [SCENARIOS](../../barbershop/SCENARIOS.md).
- Try **S19 batch_reminders**: set `batch_reminders=1`, call `POST /api/clock/advance` with `{"hours":24}`, and find the batch id in the events. See [SCENARIOS](../../barbershop/SCENARIOS.md).

## Check yourself
**Q1.** Your product has a live chat feature and a nightly job that tags 2 million old documents, due by morning. Which setup is best?

A. Send both through standard requests with more retries.
B. Move the chat feature to the Batch API to make it cheaper.
C. Send the nightly job through the Batch API, and keep chat on standard requests with rate-limit handling.
D. Queue chat requests behind the nightly job so they share capacity.

**Q2.** One tenant sends a sudden burst, and other tenants start getting 429s too. What is the best fix?

A. Give each tenant its own quota and queue, with backpressure when a queue fills.
B. Raise the retry count for every request so the burst clears sooner.
C. Move the bursting tenant's traffic to the Batch API.
D. Raise every limit now, before measuring which limit you actually hit.

**Q3.** Before launch, you expect 1,000 requests per minute, each using about 2,000 tokens, with spikes on top. What is the best check?

A. Check only the request count, since tokens rarely matter.
B. Check only the token count, since requests are cheap.
C. Assume the Batch discount will cover any spike.
D. Compare expected requests × tokens per request against your limits, with headroom for spikes.
