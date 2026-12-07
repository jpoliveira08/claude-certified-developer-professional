# Quiz · 06 Cost and latency (8 questions, ~12 min)

Exam style: scenario, one best answer, plausible distractors. Answer before opening each answer. Aim for 6/8.

## Prompt caching (topic 2)

**Q1.** Cache hit rate fell from 90% to 0 after a release personalized a 5,000-token system prompt by adding the current timestamp and user name on its first line. You still need the personalization. What is the best fix?  
A. Add a second `cache_control` breakpoint right after the timestamp line.  
B. Keep the static content first and move the timestamp and user name after the cache breakpoint.  
C. Round the timestamp to the nearest hour.  
D. Raise `max_tokens` so more of the prompt is cached.

<details><summary>Answer</summary>

**B.** Caching matches the prefix, so anything varying early breaks it. A still includes the varying line in the prefix, C only helps for an hour at a time and still varies per user, D is unrelated to caching.
</details>

**Q2.** Each response reports cache *writes* but never *reads*. The prefix is identical, calls are 10 minutes apart and the default cache lifetime is 5 minutes. What is the best fix?  
A. Use the Batch API.  
B. Shorten the prompt.  
C. Use the longer cache lifetime option, or arrange calls closer than the lifetime.  
D. Add another cache breakpoint.

<details><summary>Answer</summary>

**C.** Entries expire between calls. A is a different discount model, B and D don't affect expiry.
</details>

## Cost model (topics 1-3)

**Q3.** A workload has a small (300-token) static input and very long outputs. Which lever is likely to matter LEAST?  
A. Caching the static input.  
B. Routing easy requests to a cheaper model.  
C. Shortening outputs.  
D. Batching work that can wait.

<details><summary>Answer</summary>

**A.** Output tokens dominate cost here, so caching a small input saves little. Check the token breakdown before choosing a lever.
</details>

**Q4 (select TWO).** Which workloads suit the Batch API?  
A. A fraud check that must answer before a payment is approved.  
B. Nightly classification of a million documents.  
C. A multi-step agent loop that reacts to each tool result.  
D. A weekly relabeling of an archive with a 24-hour tolerance.

<details><summary>Answer</summary>

**B and D.** Batch is asynchronous and cheaper, so it's for work that can wait. A needs real-time answers, and C needs each response before the next step.
</details>

## Latency budget (topic 4)

**Q5.** Users complain the app feels frozen. The full answer arrives in 8 s, within the 10 s target, but nothing appears on screen until it is complete. What is the best fix?  
A. Switch to a smaller model to cut the total time.  
B. Cache the prompt.  
C. Lower `max_tokens`.  
D. Stream the response so the first words appear immediately.

<details><summary>Answer</summary>

**D.** The problem is perceived latency (time to first token). The total already meets the target, so A and C trade quality for a problem you don't have, and B doesn't change when output appears.
</details>

**Q6.** An agent makes four independent tool calls one after another, and total latency is too high. What helps most?  
A. Have the model request all four in one turn and run them concurrently.  
B. Stream each response.  
C. Cache the tool definitions.  
D. Use a smaller model for each step.

<details><summary>Answer</summary>

**A.** Parallel execution removes serial waiting. Streaming improves time to first token, not the sum of tool times; C and D don't remove the serial dependency.
</details>

## Tenant budget (topic 3)

**Q7.** A tenant exceeded its monthly budget by 40× before anyone noticed. Which control prevents a repeat?  
A. Alerts at 80% and 100% of budget.  
B. Meter usage per tenant and enforce the budget before each call (allow, downgrade or reject).  
C. A per-key requests-per-minute rate limit.  
D. Lower `max_tokens` globally.

<details><summary>Answer</summary>

**B.** Enforce before the spend happens. A only detects (and nobody may be reading it), C limits rate, not total spend, D cuts all tenants' quality.
</details>

**Q8.** Many concurrent requests for the same tenant each pass the budget check, and together exceed the budget. What is the best fix?  
A. Retry any request that fails after passing the check.  
B. Run the budget check twice per request.  
C. Reserve the estimated cost atomically at check time, then settle with the actual cost afterwards.  
D. Hold a lock on the tenant for the full duration of each call.

<details><summary>Answer</summary>

**C.** A read-then-act check races under concurrency; a reservation closes it. D works but serializes the tenant's traffic, and A and B keep the race.
</details>
