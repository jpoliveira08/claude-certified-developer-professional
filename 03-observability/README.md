# 03 · Observability and Production Monitoring (12%, Day 9, ~1.5 h)

> **Lab-first.** Do the labs in order. Each is a small, self-contained scenario. Try it before reading anything; open a topic below only when you're stuck (each lab names which one). Afterwards compare with [labs/ANSWERS.md](labs/ANSWERS.md). When the labs are done, take the **[quiz](QUIZ.md)** (10 exam-style questions) to check what stuck.

| # | Lab | Time | Needs | Stuck? open |
|---|---|---|---|---|
| 1 | [Instrument an API call (one JSON line per call)](labs/01-instrument.ts) | ~30 min | API key | topics 1-2 below |
| 2 | [SLIs and failure cohorts from the log](labs/02-aggregate.ts) | ~30 min | nothing (offline) | topics 3, 7 below |
| 3 | [Cost doubled overnight: find the broken cache](labs/03-cache-miss-hunt.ts) | ~20 min | nothing (offline) | topic 4 below |
| 4 | [Debuggable logs under zero data retention](labs/04-privacy-redactor.ts) | ~20 min | nothing (offline) | topic 6 below |
| 5 | [Which traces do you keep?](labs/05-sampling.ts) | ~15 min | nothing (offline) | topic 7 below |

Each topic is explained here; 📖 links are optional. Unknown word? [../glossary.md](../glossary.md). **Observability** = being able to tell what your system is doing from the data it emits.

---

**Reference topics.** Open one only when a lab sends you here.

## 1. Traces and spans

A **trace** is the full story of one request, made of nested **spans** (one unit of work each). For an agent: `agent_run` → `llm_call` (turn 1) → `tool:get_order` → `llm_call` (turn 2)… It shows *which step* was slow or wrong. **OpenTelemetry (OTel)** is the open standard for emitting traces/metrics/logs; Claude's SDKs can emit OTel spans.

📖 https://platform.claude.com/docs/en/manage-claude/opentelemetry · https://platform.claude.com/docs/en/manage-claude/opentelemetry/sdk · https://opentelemetry.io/docs/concepts/signals/

## 2. Metrics and logs per call

Numbers to record for every call: input tokens, output tokens, **cache read / cache creation tokens**, cost, latency (time-to-first-token *and* total), `stop_reason`, error type, plus tags: model, tenant, feature, prompt version. Use **structured logs**: one JSON event per call with ids, so you can query ("all `max_tokens` stops for tenant X") instead of grepping text.

📖 https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api · https://platform.claude.com/docs/en/managed-agents/session-observability

## 3. SLIs, SLOs, alerting

**SLI** = a measured number ("% of tasks finishing successfully", "p95 latency"). **SLO** = the target for it ("99% over 30 days"). **p95** = 95% of requests are faster than this; tails hide in p95/p99 and per-tenant slices, not averages. Alert on SLO burn, not every blip.

📖 https://sre.google/sre-book/service-level-objectives/

## 4. Cache performance

Cache hit ratio = cache_read / (cache_read + cache_creation + uncached input). A sudden drop means something changed the start of your prompt. (Prompt caching is explained in [folder 06](../06-cost-latency/README.md).)

📖 https://platform.claude.com/docs/en/build-with-claude/cache-diagnostics

## 5. Quality drift

**Drift** = quality silently changes (new model version, prompt edit, data change). Detect it by running a fixed eval on sampled production traffic regularly and comparing with the baseline. Watch especially after model updates.

## 6. Privacy and zero data retention (ZDR)

If a customer's data must not be stored (**ZDR**), don't log prompts/completions. Log *metadata*: ids, token counts, latency, tool names, hashes. Make content capture a config flag that is **off** by default.

📖 https://platform.claude.com/docs/en/manage-claude/api-and-data-retention

## 7. Trace analysis at scale

You can't read a million traces. **Sample** (keep 100% of errors and slow traces, a small % of healthy ones), **aggregate**, and do **failure-cohort analysis**: group failures by model / tool / tenant / stop_reason to find a systemic cause no single trace shows. Also record which retrieved sources and tool results fed an answer (**grounding traceability**) so answers can be audited.

## Exam traps

- Logging full prompts when the scenario says ZDR or regulated data.
- Alerting on averages. Latency/cost problems hide in p95/p99 and per-tenant tails.
- Debugging by reading individual traces when the problem is a cohort pattern (or the reverse: aggregates that hide a one-off).
- Cost up with flat traffic → look at cache metrics and token-per-request, not request count.


## Practice questions

**Q1.** Monthly cost doubled with flat request volume. Cache-read tokens fell to near zero right after a release that added the current timestamp at the *top* of the system prompt. What happened and what's the fix?
A. Rate limits; add retries. B. The changing prefix invalidates the prompt cache; move dynamic content after the cache breakpoint. C. The model got pricier; switch models. D. Streaming is on; turn it off.

**Q2.** A ZDR customer needs debuggable traces. What should telemetry capture?
A. Full prompts and completions in logs. B. Metadata only (ids, token counts, latency, stop_reason, tool names, hashes) with content capture disabled. C. Nothing. D. Copy prompts to a separate database.

**Q3.** Median latency is fine, a few users complain, and individual traces look normal. Next step?
A. Dismiss as noise. B. Aggregate across traces (cohorts by tenant/tool/model, p95/p99) and keep 100% of slow traces. C. Scale up the servers. D. Lower max_tokens everywhere.

<details><summary>Answers</summary>

**Q1: B.** Prefix caching: any change before the breakpoint is a cache miss for every request.
**Q2: B.** Metadata is enough to diagnose most issues and respects ZDR.
**Q3: B.** Tail problems and cohorts are invisible in medians and single traces.
</details>
