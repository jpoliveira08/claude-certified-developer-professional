# Quiz · 03 Observability (10 questions, ~15 min)

Exam style: scenario, one best answer, plausible distractors. Answer before opening each answer. Aim for 8/10.

## Instrument (topics 1-2)

**Q1.** During a 429 rate-limit storm your dashboard still shows healthy latency, cost and error rate. The telemetry wrapper only records calls that return a response. Which change fixes the monitoring gap?  
A. Add retries with exponential backoff so the 429s stop reaching users.  
B. Alert on the provider's status page instead of on your own metrics.  
C. Record failed calls too (status code, latency, no tokens) in a catch/finally path, then rethrow the error.  
D. Shorten the dashboard refresh interval so errors surface sooner.

<details><summary>Answer</summary>

**C.** The wrapper is blind to failures, so the fix is in the instrumentation. A fixes user impact, not visibility (and hides the errors from the dashboard even more). B depends on a third party's view of *your* traffic. D refreshes data that was never recorded.
</details>

**Q2.** One agent request took 40 s. It made 3 LLM calls and 6 tool calls. You must find which step was responsible. Which telemetry answers this?  
A. A trace with a span per LLM call and per tool call, nested under the agent run.  
B. Per-model p95 latency, split by model and endpoint.  
C. Structured logs with a timestamp and request id for each completed request.  
D. Token usage per request, attributed to the run.

<details><summary>Answer</summary>

**A.** Spans attribute time to individual steps. B aggregates across requests, C only has one timestamp per request, D explains cost, not time.
</details>

## Aggregate (topics 3 and 7)

**Q3.** p50 latency is 1.2 s but p95 is 10 s. The slow requests all come from the same feature. The team proposes actions. Which is best?  
A. Scale up capacity for every feature, since the tail suggests load.  
B. Set the latency SLO on p50 because it represents the typical user.  
C. Add a 5 s client timeout so slow requests fail fast.  
D. Group the slow cohort by feature, model and stop_reason, then inspect its traces for the systemic cause.

<details><summary>Answer</summary>

**D.** Diagnose the cohort before acting. A treats an undiagnosed cause, B hides the tail, C converts slow requests into failures.
</details>

**Q4.** You define a "task success" SLI over agent runs. Which request counts AGAINST it?  
A. HTTP 200 with `stop_reason: max_tokens`, JSON cut off mid-object and rejected by the parser.  
B. HTTP 200 with `end_turn` that took 9 s against a 10 s target.  
C. A 429 that the SDK retried and which then succeeded in 1 s.  
D. A correct but terse answer the user did not reply to.

<details><summary>Answer</summary>

**A.** The user got no usable result despite a 200. B and C met the objective, and D has no evidence of failure.
</details>

## Cache-miss hunt (topic 4)

**Q5.** Cost doubled, traffic is flat, and cache-read tokens dropped to about zero right after a deploy. Some days earlier the model alias had also moved to a newer version. What do you check first?  
A. Whether rate limits caused retries that were billed twice.  
B. A diff of the prompt prefix before and after the deploy, looking for content that varies per request.  
C. Whether average output length grew.  
D. Whether the model alias change reset the cache.

<details><summary>Answer</summary>

**B.** Cache reads vanishing exactly at a deploy points to a prefix change. D would cause a one-time reset, not a permanent zero, and it happened days earlier. A and C don't explain cache reads going to zero.
</details>

**Q6.** A 6,000-token prefix is byte-identical in every request, yet cache reads are zero. Requests arrive about every 20 minutes and the default cache lifetime is 5 minutes. What is the fix?  
A. Reorder the prompt so static content comes first.  
B. Add a second cache breakpoint near the end of the prompt.  
C. Increase the prompt size so it passes the minimum cacheable length.  
D. Use the longer cache lifetime option, or keep requests closer together than the lifetime.

<details><summary>Answer</summary>

**D.** The entry expires between requests. A is already satisfied (the prefix is identical), B doesn't extend lifetime, and C: the prefix is already long enough to be cached.
</details>

## Privacy redactor (topic 6)

**Q7.** A zero-data-retention (ZDR) customer needs debuggable telemetry. Which logging design is compliant?  
A. Store prompts hashed with SHA-256 and replies in full.  
B. Truncate prompts and replies to the first 200 characters.  
C. Run a regex PII scrubber, then store the scrubbed content.  
D. Metadata only (ids, token counts, latency, stop_reason, tool names, prompt version), with content capture disabled.

<details><summary>Answer</summary>

**D.** ZDR means content is not stored. A, B and C all still persist customer content (replies, fragments, imperfectly scrubbed text).
</details>

**Q8.** For non-ZDR tenants, support sometimes needs the content to debug. Which control is best?  
A. Capture content for every tenant and restrict it with access control.  
B. Capture content for a random 5% of requests across all tenants.  
C. Content capture off by default; enable per tenant with a named owner, a reason and an expiry.  
D. Capture content only in the development environment.

<details><summary>Answer</summary>

**C.** Privacy by default with deliberate, time-boxed exceptions. A stores everything, B captures tenants who never agreed, D doesn't help production incidents.
</details>

## Sampling (topic 7)

**Q9.** You can store only 1% of traces and about 1% of requests fail. Which sampling policy lets you debug failures?  
A. Keep every error and slow trace plus a small random sample of healthy ones.  
B. Decide at request start, uniformly at random, whether to keep the trace (1%).  
C. Keep the most recent 1% of traces by time.  
D. Raise the uniform rate to 10% and shorten retention.

<details><summary>Answer</summary>

**A.** Sample by value (tail-based). B can't know at the start which request will fail, so it keeps ~1% of failures. C and D don't target the rare traces.
</details>

**Q10.** Using the policy from Q9, the error rate computed from stored traces reads 20% while reality is 1%. What is the right response?  
A. Roll back the latest release; errors increased.  
B. Nothing; the sample is random, so the rate is unbiased.  
C. Re-sample the stored traces uniformly at analysis time.  
D. Compute rates from request-level counters, or weight healthy traces by 1 / sample-rate.

<details><summary>Answer</summary>

**D.** Value-based sampling over-represents errors, so it is great for investigation and biased for rates. C is still biased because the errors are already over-kept.
</details>
