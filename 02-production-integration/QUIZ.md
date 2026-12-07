# Quiz · 02 Production integration (12 questions, ~20 min)

Biggest domain (20%). Exam style: scenario, one best answer, plausible distractors. Answer before opening each answer. Aim for 9/12.

## Classify failures (topic 1)

**Q1.** A fallback path retries every failed request against a second model. Traces show a cluster where the model declined to answer (`stop_reason: refusal`) and the retry produced the same refusal at double the cost. What is the best change?  
A. Add more retries before falling back.  
B. Switch all traffic to the second model.  
C. Disable fallbacks entirely.  
D. Branch on the stop condition: send refusals to a safety-handling path and don't retry them.

<details><summary>Answer</summary>

**D.** A refusal is a different failure class; repeating it only costs more. A multiplies cost, B and C trade one problem for another.
</details>

**Q2 (select TWO).** Which outcomes are good candidates for retry with exponential backoff?  
A. HTTP 400 invalid request.  
B. HTTP 429 rate limit.  
C. `stop_reason: refusal`.  
D. HTTP 529 overloaded.

<details><summary>Answer</summary>

**B and D.** Both are transient. A means your request is wrong, so retrying can't fix it, and a refusal needs safety handling.
</details>

## Retry storm (topic 1)

**Q3.** After a short outage, 5,000 clients retry at exactly 1 s, 2 s, 4 s, 8 s. Each wave knocks the service over again. What is the most direct fix?  
A. Use a longer fixed delay.  
B. Increase the retry count so more clients eventually get through.  
C. Add jitter to each client's backoff.  
D. Retry immediately, with no backoff, to finish sooner.

<details><summary>Answer</summary>

**C.** Identical delays synchronize clients into waves; randomness spreads them. A moves the wave, B and D add load.
</details>

**Q4 (select TWO).** Which measures reduce the load from retry waves?  
A. Raise the max retry count.  
B. Honor the server's `retry-after` header when present.  
C. Lower the base backoff delay.  
D. Queue work and apply backpressure to producers.

<details><summary>Answer</summary>

**B and D.** The server knows when it can accept again, and backpressure stops producers from outrunning you. A and C increase pressure.
</details>

## Fallback parity (topic 1)

**Q5.** The primary platform is down. The fallback platform doesn't support a beta feature that 10% of your requests rely on. What should have been done beforehand?  
A. Remove the beta feature from the product.  
B. Fail over everything and accept errors on that 10%.  
C. Verify feature parity per platform and design a degraded path or alternate route for requests needing missing features.  
D. Retry the primary until it recovers.

<details><summary>Answer</summary>

**C.** Parity is a design-time check. B silently breaks 10% of traffic, A is overkill, D never recovers during the outage.
</details>

**Q6.** A team triggers cross-model fallback on any non-success response, including refusals and context-window overflows. What is the main flaw?  
A. It fails over too quickly.  
B. It uses too few fallback models.  
C. Fallbacks never improve availability.  
D. Different stop conditions need different handling: a refusal or an over-long context isn't fixed by another model, and it adds cost.

<details><summary>Answer</summary>

**D.** Fallback fits transient availability problems; refusals and context overflow need their own paths.
</details>

## Tenant quota (topic 2)

**Q7.** One customer's burst causes rate-limit errors for all other customers sharing your Claude capacity. Which design fixes the noisy-neighbor problem?  
A. A larger global retry count.  
B. Per-tenant quotas or queues (e.g. token buckets) with backpressure.  
C. Move every tenant to the Batch API.  
D. Retry with longer delays for everyone.

<details><summary>Answer</summary>

**B.** Isolation fixes it. A and D amplify load for everyone, and C breaks interactive use.
</details>

**Q8.** A token bucket has capacity 10 and refills 5 tokens/second. A tenant is idle for 60 seconds, then sends 30 requests (cost 1 each) at the same instant. How many are allowed?  
A. 5  
B. 30  
C. 10  
D. 60

<details><summary>Answer</summary>

**C.** The bucket refills only up to its capacity (10), so the burst is capped at 10 and the rest are rejected until it refills.
</details>

## RAG stage diagnosis (topic 5)

**Q9.** A RAG assistant answers wrongly. Logs show the right document was retrieved in the top-5, but the reranker pushed it out of the top-3 given to the model. Where do you fix it?  
A. Rewrite the generation prompt.  
B. Re-index the corpus.  
C. Use a larger generation model.  
D. Improve the reranking stage, and measure it.

<details><summary>Answer</summary>

**D.** The failing stage is rerank. A and C act on a stage that never saw the document, and B isn't needed (it is indexed and retrieved).
</details>

**Q10.** For a question the corpus can't answer, the assistant confidently invents an answer. Which change addresses this?  
A. Retrieve more chunks per query.  
B. Answer only from retrieved sources, cite them, and say "I don't know" when they don't contain the answer.  
C. Add a longer system prompt about being polite and careful.  
D. Cite fewer sources to reduce clutter.

<details><summary>Answer</summary>

**B.** Citations plus an uncertainty declaration are the grounding practice. More chunks (A) can't help if the answer isn't in the corpus.
</details>

## Canary rollout (topic 4)

**Q11.** A canary has handled 8 requests with 2 errors, and the script rolls back. What is the flaw?  
A. Nothing: 25% errors is clearly too high.  
B. It should have promoted instead.  
C. The sample is too small to judge; require a minimum sample size before promoting or rolling back.  
D. Canaries shouldn't be used for prompt changes.

<details><summary>Answer</summary>

**C.** Tiny samples are noise. Gate decisions on a minimum sample size.
</details>

**Q12 (select TWO).** Besides error rate, which signals would you gate a prompt rollout on?  
A. The prompt's character count.  
B. p95 latency (and cost).  
C. Which engineer wrote it.  
D. Quality scores from an eval run on sampled traffic.

<details><summary>Answer</summary>

**B and D.** Latency/cost and quality are what LLM changes tend to move. A and C don't measure user impact.
</details>
