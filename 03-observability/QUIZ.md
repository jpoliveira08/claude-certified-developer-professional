# Quiz · 03 Observability (10 questions, ~15 min)

Answer before opening each answer. Aim for 8/10.

## Lab 01 · Instrument

**Q1.** During a rate-limit incident your dashboard still shows healthy latency and cost. The wrapper only records calls that return a response. What is the fix?
A. Record failed calls too (status code, latency, no tokens), then rethrow the error. B. Sample fewer calls. C. Hide the error rate panel. D. Increase timeouts.

<details><summary>Answer</summary>

**A.** A monitor that only sees successes hides exactly the failures you need to see.
</details>

**Q2.** One agent request took 40 seconds. You need to know which step was responsible. What telemetry gives that?
A. A daily average latency. B. A distributed trace with a span per LLM call and per tool call, nested under the agent run. C. The invoice. D. Total token count only.

<details><summary>Answer</summary>

**B.** Spans show where the time went. Averages and totals can't attribute a single slow request.
</details>

## Lab 02 · Aggregate

**Q3.** p50 latency is 1.2 s but p95 is 10 s, and the slow requests share one feature. What do you do?
A. Report the median and move on. B. Investigate the slow cohort (group by feature/model/tenant/stop_reason) to find the systemic cause. C. Scale up everything. D. Lower the p95 target.

<details><summary>Answer</summary>

**B.** Tails hide in percentiles and cohorts. A and D ignore it; C isn't diagnosed.
</details>

**Q4.** For a "task success" SLI over agent runs, which should count as failures?
A. Only HTTP errors. B. HTTP errors plus truncated (`max_tokens`) and refused responses, since the user didn't get a usable answer. C. Nothing: any 200 is a success. D. Only slow requests.

<details><summary>Answer</summary>

**B.** SLIs measure user outcomes. A truncated or refused response is a 200 that failed the task.
</details>

## Lab 03 · Cache-miss hunt

**Q5.** Cost doubled, traffic is flat, and cache-read tokens fell to near zero right after a deploy. What do you check first?
A. The rate limit. B. A diff of the prompt prefix before vs after (dynamic content added near the start?). C. The model's context window. D. Streaming settings.

<details><summary>Answer</summary>

**B.** Prompt caching matches the prefix; anything that changes early invalidates the rest.
</details>

**Q6.** A cached prefix is identical in every request, but cache reads are still zero. Requests arrive once every 20 minutes and the cache lifetime is 5 minutes. What's the most likely cause and fix?
A. The cache expired between requests; extend the lifetime (longer TTL option) or batch/keep requests closer together. B. Caching is broken for this account. C. The prompt is too short. D. Output tokens are too high.

<details><summary>Answer</summary>

**A.** Entries expire after their TTL, so sparse traffic never reads them. (C is possible in general, but the scenario says it's been working when requests are frequent.)
</details>

## Lab 04 · Privacy redactor

**Q7.** A zero-data-retention customer needs debuggable telemetry. What do you log?
A. Full prompts and replies. B. Metadata only (ids, token counts, latency, stop_reason, tool names, a hash or prompt version), with content capture disabled. C. Nothing. D. Replies only.

<details><summary>Answer</summary>

**B.** Metadata supports most debugging without storing what the customer typed.
</details>

**Q8.** For non-ZDR tenants you sometimes need content to debug. Best control?
A. Always capture content. B. Content capture off by default; enable per tenant explicitly (with an owner and an expiry). C. Capture only on Fridays. D. Capture content in client browsers.

<details><summary>Answer</summary>

**B.** Privacy by default, with deliberate, time-boxed exceptions.
</details>

## Lab 05 · Sampling

**Q9.** You can store only 1% of traces. A uniform 1% random sample misses almost every failure (about 1% fail). Better policy?
A. Keep all error and slow traces plus a small random sample of healthy ones. B. Keep none. C. Keep only the first 1% chronologically. D. Keep traces from one tenant only.

<details><summary>Answer</summary>

**A.** Sample by value: the interesting traces are rare.
</details>

**Q10.** You compute "overall error rate" from the stored traces from Q9's policy and it reads 20%, while reality is 1%. Why, and what do you do?
A. The model is failing more. B. The kept set over-represents errors; compute rates from request-level metrics (or weight healthy traces by 1/sample-rate). C. Sampling is random so it's unbiased. D. Increase the error threshold.

<details><summary>Answer</summary>

**B.** Value-based sampling is great for investigation but biased for rates.
</details>
