# Topic 1 · How cost is made up

Module: [06 Cost and latency](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- Cost = tokens × price, split into four buckets: uncached input (normal input tokens), output, cache writes (storing a reusable prompt prefix) and cache reads (reusing one).
- Output tokens (the text Claude generates) usually cost the most per token, so an output-heavy app needs a different fix than an input-heavy one.
- Forecast = requests per day × average tokens per request × price, plus growth.
- Example (made up): 10,000 requests a day at 1,200 tokens each is 12M tokens a day; split that into input and output before picking a fix.
- Common confusion: optimizing before measuring. Check your real token breakdown from usage data first, not a guess.

## In the barbershop
- The cost totals on `/obs` come from `/api/obs/cost` in [server.ts](../../barbershop/server.ts): input, cache, and output tokens are summed on their own.
- `costOf` in [config.ts](../../barbershop/config.ts) multiplies each token bucket by its own price, so one bucket can drive the bill.

## Check yourself
**Q1.** A team wants to cut its monthly API bill. Its app produces long reports (about 3,000 output tokens per call) from short prompts (about 400 input tokens). What should it check first?
A. Pull its real token mix from usage data to see whether output or input drives cost.
B. Shorten the 400-token prompts, since input tokens are where most of the money goes.
C. Switch every call to the cheapest model right away, without measuring anything.
D. Count only requests per day, since call volume alone sets the cost.

**Q2.** A product sends about 5,000 requests a day, averaging 800 tokens each. Which formula should the cost forecast use?
A. Requests per day × the largest request seen × price.
B. Total tokens from last month only, with no growth term.
C. Requests per day × average tokens per request × price, plus growth.
D. Requests per day × price, since tokens per call average out.

**Q3.** Two workloads each use 1M tokens in total, but one is mostly output and the other mostly input. Why can their costs differ?
A. Cache writes and cache reads are priced the same as uncached input, so the split does not matter.
B. Output tokens are usually the cheapest per token, so the output share rarely changes cost.
C. Cost depends only on total tokens, not on which kind of token they are.
D. Output tokens usually cost the most per token, so an output-heavy workload can cost more than its total token count suggests.
