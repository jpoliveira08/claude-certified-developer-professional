# 02 · Production Integration, Reliability, and Knowledge Grounding (20%, Days 6-8, ~4.5 h)

> **Read, then quiz.** Read the topics in order. Each is explained in a few lines; 📖 links are optional deeper reading. When you're done, take the **[quiz](QUIZ.md)** (12 exam-style questions) to check what stuck.

## Topics at a glance

| # | Topic | The exam question it answers |
|---|---|---|
| 1 | Reliability: classify the failure before reacting | Retry, don't retry, or degrade? |
| 2 | Scale and throughput | Which limit is the bottleneck, and how do you stop one tenant starving the rest? |
| 3 | Production MCP | How do you run remote tools safely and version them? |
| 4 | Change management: models and prompts | How do you ship a model or prompt change safely? |
| 5 | Retrieval (RAG) and grounding | Which stage of the pipeline failed? |

Biggest domain. Each topic is explained here; 📖 links are optional deeper reading. Unknown word? [../glossary.md](../glossary.md).

---

**Topics.** Read them in order.

## 1. Reliability: classify the failure before reacting

Quick refresher: HTTP status **4xx** = your request is wrong (retrying can't fix it); **5xx** = the server had a problem (often temporary). The same symptom ("request failed") has different cures:

| What happened | Right reaction |
|---|---|
| 429 rate limit | Retry with exponential backoff + jitter; honor `retry-after` |
| 500 / 529 overloaded | Retry with backoff; after repeated failures open a **circuit breaker** and degrade gracefully |
| 400 / 401 / 403 | Don't retry (bad request or credentials) |
| `stop_reason: max_tokens` | Not a failure to retry blindly: raise the output budget or ask for shorter |
| `stop_reason: refusal` | Not retryable: route to a safety-handling path |
| Context window exceeded | Compact/trim context, don't retry as-is |

- **Exponential backoff**: wait 1s, 2s, 4s… between retries. **Jitter** = add randomness so thousands of clients don't all retry at the same instant (a "thundering herd").
- **Circuit breaker**: after N failures, stop calling the broken dependency for a while, then try one test call.
- **Fallback** (other model/region/platform): only for failure classes a fallback can fix. Check **feature parity**: the other platform may lack a beta feature you use.
- **Graceful degradation**: serve something worse (cached answer, smaller model, "try later") instead of an error page.

📖 https://platform.claude.com/docs/en/api/errors · https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons · https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback · https://platform.claude.com/docs/en/api/beta-headers · Cloud platforms: [Bedrock](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock), [Google Cloud](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/overview), [Foundry](https://platform.claude.com/docs/en/build-with-claude/claude-in-microsoft-foundry)

## 2. Scale and throughput: find the binding constraint

- **Rate limits** cap how much you can send: requests per minute, tokens per minute. Three things can be the bottleneck: request count, token throughput, or (for bulk work) batch economics. **Measure which one you actually hit** before fixing.
- **Queue + backpressure**: when demand exceeds capacity, queue work and slow producers rather than retrying in a storm.
- **Multi-tenant** (many customers share your system): one tenant's burst must not starve others → per-tenant quotas/queues, isolation (e.g., separate workspaces), per-tenant cost allocation.
- **Batch API**: asynchronous, cheaper, for work that can wait (hours). Not for interactive traffic.
- **Capacity planning**: expected requests × tokens per request vs your limits, plus headroom for spikes. **Service tiers** can raise reliability for priority traffic.

📖 https://platform.claude.com/docs/en/api/rate-limits · https://platform.claude.com/docs/en/api/service-tiers · https://platform.claude.com/docs/en/build-with-claude/batch-processing

## 3. Production MCP

- A **remote MCP server** runs over HTTP (not on the user's machine), so it needs **authentication**, typically **OAuth** (a standard way to grant an app scoped access without sharing passwords).
- **Tool/schema versioning**: renaming a tool or changing its arguments/meaning is a **breaking change**. Version it, keep the old one during migration, test with evals.
- A **gateway** (central proxy) can handle auth, routing and logging, and keep per-platform configuration consistent.

📖 https://platform.claude.com/docs/en/agents-and-tools/remote-mcp-servers · https://platform.claude.com/docs/en/agents-and-tools/mcp-connector · https://modelcontextprotocol.io (see "Authorization")

## 4. Change management: models and prompts

- **Model migration**: new versions change behavior (formatting, tool-call habits). Run your eval suite on the new model **before** switching and read the migration guide for breaking changes. Models get **deprecated** on a schedule, so track it.
- **Prompts are code**: version them, review them, and roll out progressively: **canary** (5% → 25% → 100%) behind an eval gate, with **instant rollback**.
- **API versions and beta headers**: opting into betas can break when they change.

📖 https://platform.claude.com/docs/en/about-claude/models/migration-guide · https://platform.claude.com/docs/en/about-claude/model-deprecations · https://platform.claude.com/docs/en/api/versioning

## 5. Retrieval (RAG) and grounding

- **RAG** = retrieve relevant text, put it in the prompt, then generate. **Agentic search** = let the agent search in a loop (more flexible, slower, costlier).
- **Chunking** = how you split documents. **Embeddings** = number lists representing meaning, so similar text is "near" in vector space. **Hybrid search** = keyword (BM25) + vector together. **Reranking** = a second, more precise pass reordering the top results.
- **Grounding**: cite sources, say "I don't know" when the sources don't contain the answer, expose confidence.
- **Diagnose by stage**: was the right doc in the index → retrieved in the top-k (recall) → ranked high (rerank) → used correctly by the model (groundedness)? Fix the stage that failed, not the prompt by default.

📖 https://platform.claude.com/docs/en/build-with-claude/embeddings · https://platform.claude.com/docs/en/build-with-claude/citations · https://platform.claude.com/docs/en/build-with-claude/search-results · https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations

## Exam traps

- "Retry everything more" is almost always wrong. The stop condition decides.
- A fix in the wrong stage (e.g., a bigger model when retrieval never found the doc).
- Fallback that silently loses a feature on the other platform.
- Big-bang prompt/model rollout without eval gate and rollback.
- Using Batch for interactive requests, or realtime for a nightly job.


## Practice questions

**Q1.** One tenant's traffic spike causes 429s for every tenant. Best change?
A. Raise retry count for all requests. B. Add per-tenant quotas/queues with backpressure. C. Move all traffic to the Batch API. D. Disable retries.

**Q2.** A RAG assistant gives wrong answers. Traces show the correct document exists in the index but isn't in the top-10 retrieved chunks; the model summarizes what it got faithfully. What's the most targeted fix?
A. Rewrite the generation prompt. B. Improve retrieval (hybrid search, chunking, reranking) and measure recall@k. C. Add citations. D. Use a larger model.

**Q3.** A prompt change shipped to 100% of traffic and quality dropped. What process prevents this?
A. Ship faster so problems surface sooner. B. Version the prompt, gate on evals, roll out progressively with instant rollback. C. Ask users to report issues. D. Freeze prompts forever.

**Q4.** Your primary region is down; the fallback platform doesn't support a beta feature your agent uses. Best approach?
A. Fail over blindly. B. Check feature parity ahead of time and design a degraded mode (or different fallback) for the missing feature. C. Retry the primary until it returns. D. Remove the feature everywhere.

<details><summary>Answers</summary>

**Q1: B.** Isolation + backpressure. A worsens the storm; C is wrong for interactive load; D doesn't fix starvation.
**Q2: B.** Failure is at the retrieval stage, so fix that stage and measure it. A/C/D operate on stages that worked.
**Q3: B.** Versioning + eval gate + canary + rollback is the standard change-management loop.
**Q4: B.** Parity must be verified before the outage; design the degraded path in advance.
</details>

## Topic checks

Each topic has a short page with 3 questions in [topics/](topics/). Answers:

| Topic | Page | Answers |
|---|---|---|
| 1 | [Classify failures](topics/01-classify-failures.md) | 1-B, 2-D, 3-A |
| 2 | [Scale and throughput](topics/02-scale-throughput.md) | 1-C, 2-A, 3-D |
| 3 | [Production MCP](topics/03-production-mcp.md) | 1-D, 2-B, 3-C |
| 4 | [Change management](topics/04-change-management.md) | 1-A, 2-C, 3-B |
| 5 | [RAG and grounding](topics/05-rag-grounding.md) | 1-C, 2-B, 3-D |
