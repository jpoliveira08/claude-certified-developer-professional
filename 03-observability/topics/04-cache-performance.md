# Topic 4 · Cache performance

Module: [03 Observability](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Cache hit ratio** = cache_read / (cache_read + cache_creation + uncached input). **Cache read** is input served from the prompt cache, **cache creation** is input written to it, and **uncached input** is input that was not cached.
- The cache matches the prompt from its start. A **cache breakpoint** is the marker where the cached part ends. Any change before that marker makes the request a miss, and the stored copy cannot be reused.
- Example: a timestamp added at the top of the system prompt is different on every call, so cache reads drop to near zero, even though the rest of the prompt is the same.
- Cache reads are billed at a lower rate than normal input, so a broken cache raises cost even when the request count is flat.
- Common confusion: if cost rises with flat traffic, check the cache ratio and tokens per request, not the request count.

## How to spot it in a scenario
- **"Cost doubled, request volume is flat"**. Signal: the cause is the size or the caching of each request, not the number of requests.
- **"Cache reads fell to near zero on a specific date"**. Signal: something changed the start of the prompt on that date (a release, a prompt edit).
- **"A value that changes per request (timestamp, user name, random order) sits in the system prompt"**. Signal: it breaks the prefix if it sits before the breakpoint.
- **Distractors to ignore unless the scenario says so**: a price change or streaming. Neither changes the start of the prompt, so neither stops cache reads by itself.

## How to solve it
1. **Split the cost into its drivers: request count, tokens per request, and cache reads.** Why: with flat requests, the extra cost must come from more tokens per request or fewer cache reads.
2. **Compute the cache hit ratio per day, with the formula above.** Why: a sudden drop with a date tells you when to look. A slow drift has a different cause.
3. **Diff the prompt prefix before and after the change date.** Why: the cache only breaks when the start of the prompt differs, so the diff shows the exact line that changed (for example, a new timestamp or an unsorted list).
4. **Keep static content first and move per-request content below the breakpoint.** Why: then the start of each call is identical, and the cache can be read again.
5. **Check the ratio the day after the fix.** Expected result: cache reads return near their earlier level and cost falls back.
- **Rule:** flat requests, a cache-read drop on a change date, and a per-request value in the prompt start point to a prefix change. Fix the prefix. Retries and model prices are not the cause.

## Worked scenario
After a release, the service list in the system prompt comes out in a different order on each run. Requests stay at 20,000 a day. Cache reads fell from about 90% of input to about 5%, and daily cost rose from $40 to $75. What is the best fix?
- A. Add retries to the calls. Wrong: the request count is flat, so retries are not the extra cost.
- B. Sort the service list in a fixed order and keep it above the breakpoint. Best: the start of every call is identical again. Expected result: the hit ratio returns toward 90% the next day and cost falls back toward $40.
- C. Move to a cheaper model. Wrong: the price per token did not change; the cache broke. A new model also changes answers and still pays full price for every uncached token.
- D. Raise `max_tokens` so answers have more room. Wrong: the output limit does not change the input that stopped being cached.

## Wrong answers the exam uses
- **"Add retries or rate limits."** Retries add calls. With flat requests they are not the cause.
- **"Switch to a cheaper model."** Changes price and quality, not caching. It hides the bug.
- **"Shorten or lengthen the answers."** Output length is not the input cache. Check the input side first.

## In the barbershop
- Look at [agent.ts](../../barbershop/agent.ts) around lines 64 to 105: the static prompt blocks are marked for caching, and the per-customer notes come last in a block that is not cached.
- Try **S20 mid_conversation_note** (verified live): take over in `/barber`, hand the chat back, then send two more messages. In `/obs`, the trace for the first message after the hand-back has a model-call span with `barber_note: true`, and its cache-read tokens stay high (about 2,000). The next trace shows `barber_note` false. The note sits at the end of the prompt, so it does not break the prefix. See [SCENARIOS](../../barbershop/SCENARIOS.md).

## Check yourself
**Q1.** Your monthly bill doubled, but request volume is flat. On the day a release shipped, cache-read tokens fell to near zero. That release put the current timestamp at the top of the system prompt. What is the most likely cause, and the fix?
A. The changed prompt start breaks cache hits; move the timestamp below the cache breakpoint.
B. Rate limits are throttling calls; add retries.
C. The model price went up; switch to a cheaper model.
D. Streaming is on; turn it off.

**Q2.** Your dashboard needs one number that shows how much of the input came from the cache. Which formula is correct?
A. cache creation / total requests
B. cache read / total requests
C. cache read / (cache read + cache creation + uncached input)
D. uncached input / cache read

**Q3.** Cost rose 40% this week with the same number of requests. Which metric should you check first?
A. The number of requests per day.
B. Cache hit ratio and tokens per request.
C. The number of distinct tenants.
D. The server CPU usage.
