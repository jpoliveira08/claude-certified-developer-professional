# Topic 2 · Metrics and logs per call

Module: [03 Observability](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- For every call, record **input tokens**, **output tokens**, **cache read** and **cache creation** tokens (input served from, or written to, the **prompt cache**: a stored copy of a prompt's start that later calls can reuse), **cost**, **latency**, **`stop_reason`** (why the model stopped) and the **error type**.
- `stop_reason` values to know: `end_turn` (the model finished), `tool_use` (it wants a tool run), `max_tokens` (it hit the output limit, so the reply is cut off).
- Latency has two numbers: **time-to-first-token** (TTFT, how long until the first word arrives) and total time. Users who say "it is slow to start" feel TTFT.
- Tag each record with model, tenant (the customer account), feature and prompt version, so you can slice the numbers by them.
- Use **structured logs**: one JSON event per call, with ids. Then "all `max_tokens` stops for tenant X" is a filter, not a text search.

## How to spot it in a scenario
- **"Why did cost per feature or per tenant change?"** Signal: you need per-call tokens and tags on every call, or the question cannot be answered.
- **"How many calls ended with X for tenant Y?"** Signal: the fields exist only if each call record has them; plain text lines cannot be filtered reliably.
- **"Users say it feels slow to start replying, but total time looks normal"**. Signal: measure TTFT.
- **"Failed calls are missing from the dashboard"**. Signal: the wrapper records only successful responses; failures need their own record (status or error type, latency, no tokens).
- **"Answers are cut off"**. Signal: look at `stop_reason`, not at the answer text.

## How to solve it
1. **Write down the question the data must answer (who, what, how much).** Why: a field you never record cannot be queried later, so the question decides the fields.
2. **Record the per-call numbers: tokens, cache tokens, cost, latency, TTFT, `stop_reason`, error type.** Why: each one answers a question. Tokens and cost answer "where does the money go"; TTFT answers "why does it feel slow"; `stop_reason` answers "why is the reply cut off".
3. **Add the tags: tenant, feature, model, prompt version.** Why: tags let you group the numbers, for example "cost of feature X since prompt v2".
4. **Write one structured event per call, failures included.** Why: a failed call with no record is invisible. Record it in the error path and rethrow, so the app's behaviour does not change.
- **Rule:** if the question filters or groups (by tenant, by `stop_reason`, by feature), that field must exist on every call record. A text sentence cannot be grouped.

## Worked scenario
Support asks: "How many of tenant Acme's replies this week ended with `stop_reason` = `max_tokens`?" Today the logs are text lines such as "call finished ok". What is the best change?
- A. Add more retries so fewer calls end early. Wrong: retrying the same call with the same limit gives the same cut-off, and the count is still unknown.
- B. Emit one structured event per call with the tenant id and `stop_reason`. Best: the query "tenant = Acme and `stop_reason` = `max_tokens`" now returns a count, for example 37 out of 412 calls this week.
- C. Count the log lines written per day. Wrong: it counts all calls, with no link to the tenant or the stop reason.
- D. Turn on streaming so answers are shorter. Wrong: streaming changes how the same reply is delivered, not how long it is.

## Wrong answers the exam uses
- **"Grep the logs."** Free text cannot be filtered reliably by tenant or stop reason. Use structured fields.
- **"Log only the final answer."** Tokens, cost and latency are gone, so the finance question cannot be answered.
- **"Average latency is fine."** An average hides TTFT. A normal total time can still hide a slow first word.

## In the barbershop
- Look at `logEvent` in [db.ts](../../barbershop/db.ts): each `llm_call` row in the `events` table stores input and output tokens, cache tokens, cost, latency and `prompt_version`. Its `payload_json` holds `stop_reason`, `ttft_ms` and the prompt variant. See the `llm_call` event in [agent.ts](../../barbershop/agent.ts).
- The barbershop has one shop and no tenant field, so there is nothing to group by tenant. The `conversation_id` is the closest grouping key.
- Try **S14 streaming** (set `streaming` = `1`): the model-call span shows `ttft_ms`. Try **S04 rate_limit**: the failed calls are `error` events with the HTTP status and latency. See [SCENARIOS](../../barbershop/SCENARIOS.md).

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
