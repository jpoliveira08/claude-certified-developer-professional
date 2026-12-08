# Topic 2 · Scale and throughput: find the binding constraint

Module: [02 Production integration](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Rate limits** cap how much you can send, set per model class and measured per minute: **requests per minute** (RPM, how many calls), **input tokens per minute** (ITPM) and **output tokens per minute** (OTPM), counted in tokens, the units the model reads and writes. The limit you hit first is the **binding constraint**.
- **Queue + backpressure**: a queue holds work that arrives faster than you can serve it; backpressure means the producer is slowed or told "not now" when the queue is full. It replaces a retry storm.
- **Multi-tenant** (many customers share one system): a per-tenant **quota** (an allowance per customer) or queue stops one customer's burst from starving the others.
- **Batch API**: you submit many requests at once, the work runs asynchronously (results come back when all requests are done or after 24 hours, whichever is first), and it costs 50% of standard prices. It is for work that can wait, never for a user watching a chat reply.
- Common confusion: Batch is cheaper (50% of standard prices) because results come back later, not because the work is slow. A nightly job fits it; a live chat does not.

## How to spot it in a scenario
- The stem mentions **429s for many customers** or **one customer's spike** affecting others. That is a shared-capacity problem; look for per-tenant isolation.
- The stem has **two kinds of traffic** side by side: a user waiting now, and a bulk job due later. Split them; the waiting user stays on standard requests.
- The team proposes **raising a limit or a retry count** with no measurement. Signal that the step "measure which limit" is missing.
- The stem gives **expected load** (requests per minute, tokens per request). That means a capacity check: multiply, then compare with the limit.
- The word **"cheaper"** appears next to a user-facing feature. Batch is the wrong answer there, however cheap.

## How to solve it
1. **Sort the work: waiting or can wait?** Why: this decides standard requests (a user is waiting) or Batch (results are needed by a later time). Never mix them on one path.
2. **Compute demand per minute.** Example: 300 requests per minute × 4,000 tokens per request = 1,200,000 tokens per minute. Why: this is the number you compare with your limits, and it must include peak spikes, not just the average.
3. **Find the limit you actually hit.** Compare requests and tokens separately with your limits. Why: adding capacity on the wrong axis changes nothing. The 429 response says which limit was exceeded. Measure the 429s and the provider's usage page before changing anything.
4. **Protect shared capacity.** Give each tenant a quota, often a **token bucket** (a bucket of allowance that refills over time). Example: capacity 20, refill 4 per second. A tenant idle for 60 seconds starts with 20 (the bucket never holds more than its capacity). If it sends 50 at once, 20 pass and 30 wait in its queue or are rejected. One second later, 4 more can pass. Why: the burst is capped, so others keep their share.
5. **Apply backpressure when the queue fills.** Why: a full queue tells producers to slow down, which prevents the retry storm from topic 1.

**Rule:** measure the binding limit first, put waiting users on standard requests with per-tenant limits, and put bulk work that can wait on Batch.

## Worked scenario
An email-triage feature serves 40 customers. One customer sends 5,000 messages in 2 minutes, and others start getting 429s. Separately, 800,000 archived tickets must be re-tagged by 9 a.m. What is the best setup?

- **A. Move email triage to the Batch API to cut cost.** Wrong: customers wait for triage, and Batch results come later.
- **B. Give each customer a quota and queue with backpressure for triage; send the 800,000 tickets through Batch, submitted early enough for the processing window.** Correct: the burst is capped per customer, so the other 39 keep their share; the bulk job runs off the live path. Expected result: the bursting customer's extra messages wait in its own queue while others see no 429s.
- **C. Raise the retry count for every request.** Wrong: each retry adds load to a service that is already at its limit.
- **D. Buy a higher limit now, before checking which limit is hit.** Wrong: if the limit that binds is tokens and you raised requests, nothing improves. Measure first.

## Wrong answers the exam uses
- **"Batch for everything, it's cheaper."** Tempting because of the discount. Wrong for any request a user is waiting on.
- **"More retries."** Tempting when 429s appear. Wrong: it sends more calls into a full limit.
- **"Raise the limit."** Tempting and sometimes needed, but wrong before you know which limit binds, and it does nothing for one customer starving others.
- **"Give the bursting customer a bigger share."** Tempting for a big customer. Wrong: quotas exist so that no single tenant can take the whole capacity.

## In the barbershop
- Try **S04 rate_limit**: set `inject_error=rate_limit`, `inject_count=2`, send `Oi`. The trace shows two 429 `error` spans about a second apart, then a successful call. The code waits on `retry-after` when the header is present. See [SCENARIOS](../../barbershop/SCENARIOS.md).
- Try **S09 concurrent_messages**: click **Rajada (3 msgs)** on `/`. In `/obs` the three turns run one after another, never overlapping. This is the queue idea in miniature. See [SCENARIOS](../../barbershop/SCENARIOS.md).
- Try **S19 batch_reminders**: set `batch_reminders=1`, call `POST /api/clock/advance` with `{"hours":24}`, and find the `batch_id` in the events. The reminder text comes from a Message Batch, not a live call. See [SCENARIOS](../../barbershop/SCENARIOS.md).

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
