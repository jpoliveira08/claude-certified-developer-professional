# Topic 4 · Cache performance

Module: [03 Observability](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Cache hit ratio** = cache_read / (cache_read + cache_creation + uncached input). **Cache read** is input served from the prompt cache, **cache creation** is input written to it, and **uncached input** is input that was not cached.
- The cache matches the prompt from its start. Any change before the **cache breakpoint** (the marker where the cached part ends) makes that request a miss.
- A sudden drop in the ratio means something changed the start of your prompt, such as a timestamp added at the top.
- Common confusion: if cost rises with flat traffic, check cache metrics and tokens per request, not the request count.

## In the barbershop
- Try **S20 mid_conversation_note**: take over in `/barber`, then hand the chat back. In `/obs`, the next model call has a system note and cache reads stay above zero. See [SCENARIOS](../../barbershop/SCENARIOS.md).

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
