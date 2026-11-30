# Quiz · 02 Production integration (12 questions, ~20 min)

Biggest domain (20%). Answer before opening each answer. Aim for 9/12.

## Lab 01 · Classify failures

**Q1.** A fallback path retries every failed request against a second model. Traces show a cluster of requests where the model declined to answer (`stop_reason: refusal`) and the retry produced the same refusal at double the cost. What is the best change?
A. Add more retries. B. Branch on the stop condition: route refusals to a safety-handling path and don't retry them. C. Switch all traffic to the second model. D. Disable fallbacks.

<details><summary>Answer</summary>

**B.** A refusal is a different failure class; repeating it just costs more. A multiplies cost, C/D trade one problem for another.
</details>

**Q2 (select TWO).** Which outcomes are good candidates for retry with exponential backoff?
A. HTTP 429 rate limit. B. HTTP 400 invalid request. C. HTTP 529 overloaded. D. `stop_reason: refusal`.

<details><summary>Answer</summary>

**A and C.** Both are transient. A 400 means your request is wrong (retrying can't fix it) and a refusal needs safety handling.
</details>

## Lab 02 · Retry storm

**Q3.** After a short outage, 5,000 clients retry at exactly 1 s, 2 s, 4 s, 8 s. Each wave knocks the service over again. What is the most direct fix?
A. Add jitter (a random component) to each client's backoff. B. Use a longer fixed delay. C. Increase the retry count. D. Remove backoff.

<details><summary>Answer</summary>

**A.** Identical delays synchronize clients into waves; randomness spreads them. B just moves the wave, C worsens load, D is worse.
</details>

**Q4 (select TWO).** Which two measures reduce the load from retry waves?
A. Honor the server's `retry-after` header when present. B. Queue work and apply backpressure to producers. C. Raise the max retry count. D. Lower the base backoff delay.

<details><summary>Answer</summary>

**A and B.** The server knows when it can accept again, and backpressure stops producers from sending faster than you serve. C and D increase pressure.
</details>

## Lab 03 · Fallback parity

**Q5.** The primary platform is down. The fallback platform doesn't support a beta feature that 10% of your requests rely on. What should have been done beforehand?
A. Nothing: fail over everything. B. Verify feature parity per platform and design a degraded path (or a different route) for requests needing missing features. C. Remove the feature from the product. D. Retry the primary forever.

<details><summary>Answer</summary>

**B.** Parity is a design-time check. A silently breaks 10% of traffic, C is overkill, D never recovers.
</details>

**Q6.** A team triggers cross-model fallback on any non-success response, including refusals and context-window stops. What is the main flaw?
A. It is too fast. B. Different stop conditions need different handling: a refusal or an over-long context isn't fixed by trying another model, and it adds cost. C. Fallbacks never help. D. It uses too few models.

<details><summary>Answer</summary>

**B.** Fallback fits transient availability problems; refusals and context overflow need their own paths.
</details>

## Lab 04 · Tenant quota

**Q7.** One customer's burst causes rate-limit errors for all other customers sharing your Claude capacity. Best design?
A. Per-tenant quotas or queues (e.g. token buckets) with backpressure. B. A larger global retry count. C. Move every tenant to Batch. D. Disable retries.

<details><summary>Answer</summary>

**A.** Isolation fixes the noisy-neighbor effect. B amplifies it, C breaks interactive use, D doesn't isolate anyone.
</details>

**Q8.** A token bucket has capacity 10 and refills 5 tokens/second. A tenant is idle for 60 seconds, then sends 30 requests (cost 1 each) at the same instant. How many are allowed?
A. 5 B. 10 C. 30 D. 60

<details><summary>Answer</summary>

**B.** The bucket refills only up to its capacity (10), so the burst is capped at 10. The rest are rejected until it refills.
</details>

## Lab 05 · RAG stage diagnosis

**Q9.** A RAG assistant answers wrongly. Logs show the right document was retrieved in the top-5, but the reranker pushed it out of the top-3 given to the model. Where do you fix it?
A. Rewrite the generation prompt. B. Improve the reranking stage (and measure it). C. Re-index the corpus. D. Use a bigger model.

<details><summary>Answer</summary>

**B.** The failing stage is rerank. A/D act on stages that worked, C isn't needed (the doc is indexed and retrieved).
</details>

**Q10.** For a question the corpus can't answer, the assistant confidently invents an answer. Which grounding practice addresses this?
A. Answer only from retrieved sources, cite them, and say "I don't know" when the sources don't contain the answer. B. Use a longer system prompt about politeness. C. Retrieve more chunks. D. Lower the number of cited sources.

<details><summary>Answer</summary>

**A.** Uncertainty declaration plus citations is the grounding practice; more chunks (C) won't help if the answer isn't in the corpus.
</details>

## Lab 06 · Canary rollout

**Q11.** A canary has handled 8 requests with 2 errors. The script rolls back. What is the flaw?
A. Nothing: 25% is high. B. The sample is too small to judge; require a minimum sample (and enough data) before promoting or rolling back. C. Canaries shouldn't exist. D. It should promote instead.

<details><summary>Answer</summary>

**B.** Tiny samples are noise. Gate decisions on a minimum sample size.
</details>

**Q12 (select TWO).** Besides error rate, which signals would you gate a prompt rollout on?
A. p95 latency. B. Quality scores from an eval run on sampled traffic. C. The prompt's character count only. D. Which engineer wrote it.

<details><summary>Answer</summary>

**A and B.** Latency (and cost) and quality are what LLM changes tend to move. C and D don't measure user impact.
</details>
