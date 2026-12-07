# Topic 2 · Metrics and logs per call

Module: [03 Observability](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- For every call, record **input tokens**, **output tokens**, **cache read** and **cache creation** tokens (input served from, or written to, the prompt cache), cost, latency, `stop_reason` (why the model stopped), and error type.
- Latency has two numbers: **time-to-first-token** (TTFT, when the first word arrives) and total time.
- Tag each record with model, tenant (the customer or account), feature and prompt version, so you can slice the numbers by them.
- Use **structured logs**: one JSON event per call, with ids. Then you can ask "all `max_tokens` stops for tenant X" instead of grepping text.

## In the barbershop
- Look at `logEvent` in [db.ts](../../barbershop/db.ts): each `llm_call` row stores tokens, cost, latency and prompt version, and its payload holds `stop_reason`. That is one structured record per call.

## Check yourself
**Q1.** Support asks: "How many requests for tenant X this week ended with `stop_reason` = `max_tokens`?" Today your logs are plain text lines such as "call finished ok". Which change makes this question answerable?
A. Add more retries, so fewer calls end early.
B. Emit one structured JSON event per call that includes the tenant id and `stop_reason`.
C. Count the number of log lines written per day.
D. Turn on streaming, so answers are shorter.

**Q2.** Finance asks why cost per feature rose last month. Which record should you keep for every call?
A. The final answer text only.
B. The number of requests per day only.
C. The model name only.
D. Input and output tokens, cache tokens, cost, latency, `stop_reason`, and tags for model, tenant, feature and prompt version.

**Q3.** Users say the app "feels slow to start replying", although the total time looks normal. Which measurement answers that directly?
A. Time-to-first-token, recorded next to total latency.
B. Total latency only, averaged over the day.
C. Input token count per request.
D. Number of retries per request.
