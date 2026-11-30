# Quiz · 06 Cost and latency (8 questions, ~12 min)

Answer before opening each answer. Aim for 6/8.

## Lab 01 · Prompt caching

**Q1.** You added the current timestamp and user name at the top of a 5,000-token system prompt and cache hits disappeared. Fix?
A. Raise `max_tokens`. B. Keep the static content first and move the dynamic parts after the cache breakpoint. C. Remove the system prompt. D. Disable streaming.

<details><summary>Answer</summary>

**B.** Caching matches the prefix; anything that varies early breaks it.
</details>

**Q2.** Each response reports cache *writes* but no *reads*, with an identical prefix. Calls are 10 minutes apart and the cache lifetime is 5 minutes. Best fix?
A. Use the longer cache lifetime option, or arrange calls closer together. B. Shorten the prompt. C. Use Batch. D. Stop using caching.

<details><summary>Answer</summary>

**A.** Entries expire between calls; the longer TTL (or more frequent traffic) allows reads.
</details>

## Lab 02 · Cost model

**Q3.** A workload has a small input and very long outputs. Which lever is likely to matter least?
A. Caching the (small) static input. B. Shorter outputs. C. Routing easy requests to a cheaper model. D. Batch for work that can wait.

<details><summary>Answer</summary>

**A.** Output tokens dominate cost here; caching a small input saves little. Look at the token breakdown before choosing a lever.
</details>

**Q4 (select TWO).** Which workloads suit the Batch API?
A. Nightly classification of a million documents. B. A live chat widget. C. A weekly backfill of embeddings-style labeling. D. An interactive coding assistant.

<details><summary>Answer</summary>

**A and C.** Batch is asynchronous and cheaper: for work that can wait. B/D need real-time answers.
</details>

## Lab 03 · Latency budget

**Q5.** Users stare at a blank box for 6 s, though the full answer arrives in 8 s and the product target for total time is 10 s. Best fix?
A. Use a smaller model. B. Stream the response. C. Move to Batch. D. Cache the prompt.

<details><summary>Answer</summary>

**B.** The problem is time-to-first-token; streaming addresses it. The total target is already met.
</details>

**Q6.** An agent makes four independent tool calls one after another, and total latency is too high. What helps most?
A. Streaming. B. Run the independent tool calls in parallel. C. Lower temperature. D. A longer system prompt.

<details><summary>Answer</summary>

**B.** Parallel tool execution removes serial waiting. Streaming helps TTFT, not the sum of tool times.
</details>

## Lab 04 · Tenant budget

**Q7.** A tenant exceeded its monthly budget by 40× before anyone noticed. Best control?
A. Review invoices monthly. B. Meter usage per tenant and enforce the budget before each call (allow, downgrade, or reject). C. Lower `max_tokens` globally. D. Turn off caching.

<details><summary>Answer</summary>

**B.** Enforce before the spend happens.
</details>

**Q8.** Many requests for the same tenant run at once; each passes the budget check, together exceeding it. How do you handle this?
A. Ignore it. B. Reserve the estimated cost at check time (or use an atomic counter) and settle with the actual cost afterwards. C. Check only at the end of the month. D. Add a retry.

<details><summary>Answer</summary>

**B.** Concurrency needs a reservation, not a read-then-act race.
</details>
