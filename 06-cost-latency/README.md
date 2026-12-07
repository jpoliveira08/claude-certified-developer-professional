# 06 · Cost and Latency Optimization at Scale (8%, Day 12, ~1.5 h)

> **Read, then quiz.** Read the topics in order. Each is explained in a few lines; 📖 links are optional deeper reading. When you're done, take the **[quiz](QUIZ.md)** (8 exam-style questions) to check what stuck.

## Topics at a glance

| # | Topic | The exam question it answers |
|---|---|---|
| 1 | How cost is made up | Where does the money go? |
| 2 | Prompt caching | Why are cache reads near zero? |
| 3 | Model routing, batch, budgets | How do you cut cost without losing quality, and stop one tenant overspending? |
| 4 | Latency: two different numbers | Which latency number breaks the target, and what fixes it? |

Each topic is explained here; 📖 links are optional. Unknown word? [../glossary.md](../glossary.md). Prices change, so use the pricing page for numbers: https://platform.claude.com/docs/en/about-claude/pricing

---

**Topics.** Read them in order.

## 1. How cost is made up

Cost = tokens × price, split into: uncached input, output (usually the priciest per token), cache writes, cache reads. Model your *real* mix from usage data, not guesses. Forecast = requests/day × average tokens × price, plus growth. First look at the token breakdown (output-heavy or input-heavy?) before optimizing.

📖 https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api

## 2. Prompt caching

Because the API is stateless, each call reprocesses the whole prompt. **Prompt caching** lets Claude reuse an already-processed *prefix* (start) of your prompt at a lower price.
- Reading from cache is much cheaper than normal input; **writing** to cache costs a bit more than normal input (exact multipliers on the pricing page).
- It's a **prefix match**: put static content first (system prompt, tool definitions, big documents), dynamic content last. Any change *before* a breakpoint invalidates everything after it.
- You mark breakpoints with `cache_control`. There's a minimum size to be cacheable and a time-to-live (5 min or 1 h; reads refresh it).
- Diagnose with `usage.cache_creation_input_tokens` vs `cache_read_input_tokens`. Always writing, never reading → the prefix keeps changing, or the TTL expires between calls.

📖 https://platform.claude.com/docs/en/build-with-claude/prompt-caching · https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-use-with-prompt-caching · https://platform.claude.com/docs/en/build-with-claude/cache-diagnostics

## 3. Model routing, batch, budgets

- **Routing / cascade**: send easy tasks to a cheaper, faster model (Haiku-class), escalate hard or low-confidence ones to a stronger model. Validate with evals that quality holds.
- **Batch vs realtime**: batch = asynchronous and cheaper → anything not needed immediately (nightly classification, backfills). Realtime for interactive.
- **Per-tenant budgets**: meter tokens/cost per tenant and **enforce before the call** (reject, queue or downgrade the model), not after the invoice.

📖 https://platform.claude.com/docs/en/about-claude/models/choosing-a-model · https://platform.claude.com/docs/en/build-with-claude/batch-processing

## 4. Latency: two different numbers

**TTFT** (time to first token: when the user first sees something) vs **total latency** (until the last token). **Streaming fixes perceived latency (TTFT), not total time.** What *does* cut total time: shorter outputs (output tokens are the slow part), a smaller/faster model, lower **effort**, fewer sequential round trips (**parallel tool execution**), cache hits, trimmed context. First measure which number violates the target, then pick the fix.

**Streaming tool calls.** Basic text streaming is in Foundations §7; this section covers the tool-call case. When the model is writing a tool call, its arguments can stream as they're generated, so the UI or the runner can show progress or start work before the call is complete. Streaming does not make the tool itself faster: the tool still runs after the arguments are complete, and total time is unchanged. Use it to remove a frozen spinner, not to cut total latency.

📖 https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency · https://platform.claude.com/docs/en/build-with-claude/streaming · https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use · https://platform.claude.com/docs/en/build-with-claude/effort

## Exam traps

- Streaming as the cure for a *total*-latency target.
- Caching with the dynamic part at the beginning of the prompt (timestamp, user name first).
- Using Batch for user-facing requests.
- Optimizing the wrong thing: look at the token breakdown first (is it output-heavy or input-heavy?).


## Practice questions

**Q1.** A chat UI feels slow because users stare at a blank box for 6 seconds, though the full answer takes 8 seconds and that's within the product target. Best fix?
A. Switch to a smaller model. B. Stream the response. C. Use Batch. D. Increase max_tokens.

**Q2.** A nightly job classifies 1M documents; results are needed by morning. Cheapest sound design?
A. Realtime calls with the strongest model. B. Batch API with a cheaper model validated by evals. C. Agent loop per document. D. Streaming.

**Q3.** A SaaS wants to stop one tenant from overspending. Best control?
A. Review the monthly invoice. B. Meter usage per tenant and enforce a budget before each call (reject, queue, or downgrade). C. Lower max_tokens globally. D. Disable caching.

<details><summary>Answers</summary>

**Q1: B.** The problem is time-to-first-token, and streaming addresses it. A/C/D target the wrong metric.
**Q2: B.** Latency-tolerant bulk work belongs in Batch; validate the cheaper model with evals.
**Q3: B.** Enforcement must happen before spend.
</details>

## Topic checks

Each topic has a short page with 3 questions in [topics/](topics/). Answers:

| Topic | Page | Answers |
|---|---|---|
| 1 | [How cost is made up](topics/01-cost-anatomy.md) | 1-A, 2-C, 3-D |
| 2 | [Prompt caching](topics/02-prompt-caching.md) | 1-B, 2-D, 3-A |
| 3 | [Routing, batch, budgets](topics/03-routing-batch-budgets.md) | 1-C, 2-A, 3-B |
| 4 | [Latency](topics/04-latency.md) | 1-D, 2-B, 3-C |
