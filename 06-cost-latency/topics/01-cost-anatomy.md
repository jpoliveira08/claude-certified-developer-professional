# Topic 1 · How cost is made up

Module: [06 Cost and latency](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- Cost = tokens × price per token, and the bill is split into four buckets: uncached input (normal input tokens), output (text Claude generates), cache writes (storing a reusable prompt prefix) and cache reads (reusing a stored prefix).
- Each bucket has its own price. Output tokens usually cost the most per token, so the same total token count can cost very different amounts.
- Forecast = requests per day × average tokens per request × price, plus growth.
- Example (made up): 10,000 requests a day at 1,200 tokens each is 12M tokens a day. Split that into input and output before you pick a fix.
- Common confusion: optimizing before measuring. Read the real token split from usage data first, not from a guess about where the money goes.

## How to spot it in a scenario
- The question gives a bill or a cost target but no token split. This means you must find the biggest bucket before choosing a fix.
- The stem gives long outputs (reports, essays, full lists) next to short prompts. Output is probably the driver, because each output token is priced higher.
- The stem gives long prompts and short answers (classify one label). Input is the driver, so caching or a shorter prompt may matter more.
- The stem says "the team wants to cut cost" and offers one fix at once (for example, "switch to the cheapest model"). The exam expects you to measure first.
- The stem gives only request counts. Requests alone do not set cost; tokens per request do.

## How to solve it
1. Get the token split per bucket from usage data (input, output, cache writes, cache reads). Why: the fix depends on which bucket is large.
2. Price each bucket: tokens × its price per million tokens. Why: a bucket with few tokens can still be the costliest one if its price is high.
3. Find the bucket with the largest dollar amount. Why: cutting a small bucket saves little, even if you cut it hard.
4. Match the lever to that bucket: output → shorter or capped outputs and lower effort; input → trimmed context and caching; repeated prompt prefix → caching (topic 2); work that can wait → Batch (topic 3).
5. Forecast with requests × average tokens × price, then add growth. Why: the forecast tells you whether the fix is worth doing at your volume.

Rule that picks the answer: the answer is the lever on the bucket that costs the most dollars, after you have measured the split.

## Worked scenario
A report generator makes 20,000 calls a day. Each call sends 1,000 input tokens and gets back 1,500 output tokens. Using made-up prices of $1 per million input tokens and $5 per million output tokens, input costs 20M × $1/M = $20 a day and output costs 30M × $5/M = $150 a day. Output is 88% of the bill. Which change saves the most?
- **Cap the reports at about 1,000 output tokens**: output falls by 500 tokens per call, which is 10M tokens × $5/M = $50 a day saved. Best, because it cuts the largest bucket.
- **Halve the 1,000-token input prompt**: saves 10M × $1/M = $10 a day. Correct direction, but only about a fifth of the output saving.
- **Switch to the cheapest model without measuring**: may save money, but it can also break report quality, and you have not checked where the cost is. Fails the "measure first" rule.
- **Count requests and set a daily limit**: limits volume, not cost per call. Fails, because the cost per call is what is high.

## Wrong answers the exam uses
- **Shorten the prompt**: tempting because "prompt" sounds like where cost starts. It fails when output is the big bucket, because output costs more per token.
- **Switch to the cheapest model right away**: tempting because it is one change. It fails because it skips measuring the split and can cost quality.
- **Count requests only**: tempting because volume is easy to see. It fails because cost depends on tokens per request, not only on request count.

## In the barbershop
- The cost totals on `/obs` come from `/api/obs/cost` in [server.ts](../../barbershop/server.ts): input, cache-read, cache-write and output tokens are summed on their own, so you can see the split.
- `costOf` in [config.ts](../../barbershop/config.ts) multiplies each token bucket by its own price, so one bucket can drive the bill.
- Try **S07 context_growth**: run the same chat with `history_limit` 4, then 30. Input tokens per call stay flat with 4 and keep growing with 30, which shows input cost growing with history.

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
